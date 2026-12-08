# PCB Forge

PCB Forge is a local PCB engineering workspace with three independent modules:

- **PCB Manufacturing**: KiCad board parsing, geometry-based DFM checks, BOM and supplier planning, project history, and export packages.
- **PCB Inspection**: upload a board photo for local YOLOv8 inference using the bundled DsPCBSD nine-class checkpoint. Results are suspected regions for human review, not certification.
- **Learning Lab**: a standalone educational page explaining six DFM concepts and PCB construction. Any example rule values are synthetic teaching examples, not fabrication rules.

Manufacturing checks are rule-based screening and are not a substitute for the chosen fabricator's DRC or acceptance. BOM and supplier figures are sample-catalogue estimates, not live quotes. Saving a request does not charge a payment method or submit an order to a factory. Inspection output is experimental and suggestive only; a clean result is not a quality certification, and image review cannot verify electrical or hidden-layer faults.

## Short demo path

1. Open **Learning Lab** and expand a DFM concept; explain that example values are educational, not supplier limits.
2. Open **Manufacturing**, upload a KiCad board, and show parsed measurements and rule-based DFM findings. Report only what the uploaded board actually returns.
3. Open **Inspection**, use a clear PCB photo, and describe YOLO boxes as suspected visual findings for human review. Do not claim the model was trained by this team unless you have verified training records.

## Run on Windows

### 1. Install prerequisites

Install Python 3.11 and Node.js 22.12 or newer. Extract this ZIP, open the extracted `pcb-ecosystem` folder in VS Code, and open a PowerShell terminal at that folder.

### 2. Set up dependencies once

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\setup.ps1"
```

The setup script creates local Python environments, installs backend and frontend packages, and creates local `.env` files from examples if needed. Local YOLO photo inspection needs no API key. Gemini-backed explanations and agent workflows need a valid key in `quality-inspection\.env`; never share that file.

### 3. Start the app

Open two PowerShell terminals in the project root.

Terminal 1:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\start-backend.ps1"
```

Terminal 2:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\start-frontend.ps1"
```

Open **http://localhost:3000** for manufacturing or **http://localhost:5173** for inspection. Keep both terminals open while using PCB Forge.

## PCB defect model requirement

The active photo-inspection model is the bundled DsPCBSD YOLOv8n checkpoint at `quality-inspection/models/dspcbsd/best.pt`, with nine classes in `classes.txt`. The project does not claim that this checkpoint was trained by the team. Its reported baseline and limitations are documented in `quality-inspection/models/dspcbsd/README.txt`; predictions remain suggestions and must be reviewed by a person. Inspection requires the YOLO dependencies from `quality-inspection/requirements-yolo.txt`.

Gemini-backed manufacturing explanations and multi-agent workflows require a valid key in `quality-inspection\.env`. Local YOLO photo inspection and deterministic manufacturing parsing/DFM checks do not depend on Gemini.
