import { useEffect, useRef, useState } from 'react';
import Header from './components/layout/Header';
import PageLayout from './components/layout/PageLayout';
import { api, type PCBDetectorStatus } from './api/client';
import type { PCBDetectionResponse } from './types/api';
import { useOrchestrationStore } from './stores/orchestrationStore';

type ReviewEngine = 'auto' | 'dspcbsd';

async function imageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
}

function displayName(name: string): string {
  return name
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [engine, setEngine] = useState<ReviewEngine>('auto');
  const [engineStatus, setEngineStatus] = useState<PCBDetectorStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PCBDetectionResponse | null>(null);

  useEffect(() => () => {
    if (preview.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    if (videoRef.current && cameraStream) videoRef.current.srcObject = cameraStream;
    return () => cameraStream?.getTracks().forEach((track) => track.stop());
  }, [cameraStream]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [health, status] = await Promise.all([api.health(), api.pcbDetectorStatus()]);
        if (!active) return;
        useOrchestrationStore.setState({ backendAvailable: health.status === 'ok' });
        setEngineStatus(status);
      } catch {
        if (active) {
          useOrchestrationStore.setState({ backendAvailable: false });
          setEngineStatus(null);
        }
      } finally {
        if (active) setChecking(false);
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const acceptFile = (next: File | undefined) => {
    if (!next) return;
    if (!next.type.startsWith('image/')) {
      setError('Choose a PCB photo in PNG, JPG, or WEBP format.');
      return;
    }
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setResult(null);
    setError('');
  };

  const openCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access needs localhost or HTTPS. You can still upload a PCB photo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      setCameraStream(stream);
    } catch (cause) {
      const reason = cause instanceof DOMException && cause.name === 'NotAllowedError'
        ? 'Allow camera access in your browser to take a live PCB photo.'
        : 'Could not open the camera. Check that it is connected and not in use.';
      setError(reason);
    }
  };

  const closeCamera = () => {
    cameraStream?.getTracks().forEach((track) => track.stop());
    setCameraStream(null);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError('Camera is still starting. Try capture again in a moment.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      setError('Could not capture the camera image.');
      return;
    }
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError('Could not capture the camera image.');
        return;
      }
      acceptFile(new File([blob], 'pcb-camera-photo.jpg', { type: 'image/jpeg' }));
      closeCamera();
    }, 'image/jpeg', 0.9);
  };

  const inspect = async () => {
    if (!file) {
      setError('Choose a clear PCB photo first.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    try {
      const base64_data = await imageToBase64(file);
      const response = await api.detectPhotoDefects({
        mime_type: file.type || 'image/jpeg',
        base64_data,
      }, engine, controller.signal);
      setResult(response);
    } catch (cause) {
      setError(cause instanceof DOMException && cause.name === 'AbortError'
        ? 'Inspection timed out after 45 seconds. Retry once, or switch the review engine.'
        : cause instanceof Error ? cause.message : 'Inspection could not be completed.');
    } finally {
      window.clearTimeout(timeout);
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview('');
    setResult(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const dsPcbReady = Boolean(engineStatus?.dspcbsd_ready);

  return (
    <>
      <Header />
      <PageLayout>
        <section className="inspection-hero card">
          <div className="inspection-eyebrow"><span className="hero-spark" aria-hidden="true">✳</span> PCB FORGE · VISUAL QUALITY CHECK</div>
          <h1>Inspect a PCB photo.</h1>
          <p>Upload one clear board image to locate suspected visible defects. Review the marked areas before making an engineering decision.</p>
          <div className="inspection-trust-row">
            <span>One photo to start</span><span>Annotated findings</span><span>Engineer verifies</span>
          </div>
        </section>

        <div className="notice" role="note"><strong>Experimental photo inspection.</strong> Results are suggestive only and have not been validated on production boards. Review every suspected finding with an engineer; a photo cannot reveal hidden-layer or electrical faults.</div>

        {checking && <div className="notice">Connecting to the inspection service…</div>}
        {!checking && !engineStatus && <div className="notice notice-error" role="alert">Inspection service is offline. Start the PCB Forge backend, then refresh this page.</div>}
        {error && <div className="notice notice-error" role="alert">{error}</div>}

        <section className="card photo-inspector">
          <div className="photo-inspector-heading">
            <div><div className="inspection-eyebrow">INSPECTION INPUT</div><h2>PCB photo</h2></div>
            <div className="photo-source-actions">
              {!cameraStream ? <button className="btn" type="button" onClick={openCamera} disabled={busy}>Take live photo</button> : <>
                <button className="btn" type="button" onClick={closeCamera}>Cancel camera</button>
                <button className="btn btn-accent" type="button" onClick={capturePhoto}>Capture photo</button>
              </>}
              {file && <button className="btn" type="button" onClick={reset} disabled={busy}>Remove photo</button>}
            </div>
          </div>

          {cameraStream && <div className="camera-preview"><video ref={videoRef} autoPlay muted playsInline aria-label="Live PCB camera preview" /><p>Position the board in the frame, then capture.</p></div>}

          <input
            ref={inputRef}
            className="visually-hidden-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => acceptFile(event.target.files?.[0])}
          />
          <button
            type="button"
            className={`photo-dropzone${dragging ? ' is-dragging' : ''}${preview ? ' has-preview' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files?.[0]); }}
            aria-label="Choose or drop a PCB photo"
          >
            {preview ? <>
              <img src={preview} alt="Selected PCB to inspect" />
              <span className="photo-file-label">{file?.name} · click to replace</span>
            </> : <>
              <span className="upload-glyph" aria-hidden="true">↑</span>
              <strong>Drop a PCB photo here or browse</strong>
              <span>PNG, JPG, or WEBP</span>
            </>}
          </button>

          <div className="photo-inspector-controls">
            <div className="engine-control">
              <label htmlFor="review-engine">Review engine</label>
              <select id="review-engine" value={engine} onChange={(event) => setEngine(event.target.value as ReviewEngine)} disabled={busy}>
                <option value="auto">Automatic</option>
                <option value="dspcbsd" disabled={!dsPcbReady}>DsPCBSD YOLOv8 · 9 classes{dsPcbReady ? '' : ' · install YOLO dependencies'}</option>
              </select>
            </div>
            <button className="btn btn-accent inspect-button" type="button" onClick={inspect} disabled={!file || busy || !engineStatus?.ready}>
              {busy ? <><span className="spinner" /> Inspecting photo…</> : 'Inspect PCB'}
            </button>
          </div>
          {engineStatus && <p className="inspection-footnote">
            {dsPcbReady ? 'Local DsPCBSD YOLOv8 is ready - 9 classes - no API key required.' : engineStatus.yolo_ready ? 'Local trained YOLO detector is ready.' : 'Local detector is not ready. Install its YOLO dependencies and verify its weights.'}
          </p>}
        </section>

        {result && <section className="card inspection-result" aria-live="polite">
          <div className="result-heading">
            <div><div className="inspection-eyebrow">INSPECTION RESULT</div><h2>{result.is_pcb === false ? 'PCB not recognized' : result.detections.length ? `${result.detections.length} suspected finding${result.detections.length === 1 ? '' : 's'}` : result.is_pcb === true ? 'No visible defects detected' : 'No detections returned'}</h2></div>
            <div className="result-meta"><strong>{result.model_name}</strong><span>{result.inference_ms} ms</span></div>
          </div>
          <p className="result-caveat">These are model findings for human review. {result.is_pcb == null && 'The selected detector does not independently verify that the image is a PCB. '}A photo cannot verify electrical continuity or hidden-layer faults.</p>
          {result.summary && <p className="inspection-summary">{result.summary}</p>}
          <div className="result-image-wrap"><img src={`data:image/jpeg;base64,${result.annotated_image_base64}`} alt="PCB photo with suspected defect regions marked" /></div>
          {result.detections.length > 0 ? <ul className="finding-list">
            {result.detections.map((finding) => <li key={finding.id}>
              <span className="finding-number">{String(finding.id).padStart(2, '0')}</span>
              <span className="finding-label">{displayName(finding.class_name)}{finding.description && <small className="finding-explanation">{finding.description}</small>}
                {(finding.visual_evidence || finding.possible_impact || finding.recommended_action || finding.verification_step) && <span className="finding-detail">
                  {finding.visual_evidence && <span><strong>Evidence:</strong> {finding.visual_evidence}</span>}
                  {finding.possible_impact && <span><strong>Possible impact:</strong> {finding.possible_impact}</span>}
                  {finding.recommended_action && <span><strong>Recommended action:</strong> {finding.recommended_action}</span>}
                  {finding.verification_step && <span><strong>Verify:</strong> {finding.verification_step}</span>}
                </span>}
              </span>
              <span className="finding-confidence">Model score {Math.round(finding.confidence * 100)}%</span>
              <span className="finding-location">x {Math.round(finding.bbox.x1)}, y {Math.round(finding.bbox.y1)}</span>
            </li>)}
          </ul> : <p className="no-findings-note">{result.is_pcb === false ? 'Use a clear PCB photo; no inspection conclusion was made.' : result.is_pcb == null ? 'The detector returned no boxes and did not validate the image as a PCB. This is inconclusive, not a pass.' : 'No regions crossed this model’s detection threshold. This does not prove the board is defect-free.'}</p>}
        </section>}
      </PageLayout>
    </>
  );
}

