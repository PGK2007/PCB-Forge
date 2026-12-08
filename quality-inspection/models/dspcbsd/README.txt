PCB 9-CLASS DEFECT DETECTION MODEL
==================================

MODEL
-----
Architecture: YOLOv8n
Dataset: DsPCBSD (Roboflow)
Classes: 9
Image size used for evaluation: 640

CLASS ORDER
-----------
0 - BMFO
1 - CFO
2 - CS
3 - HB
4 - MB
5 - OP
6 - SC
7 - SH
8 - SP

FILES
-----
best.pt:
    Trained YOLOv8n model weights.

best_thresholds.json:
    Optimized confidence threshold for each class.
    These are per-class thresholds, not one global threshold.

classes.txt:
    Exact class indices and names.

EVALUATION SUMMARY
------------------
Validation custom mean F1:
    Default thresholds:   0.765
    Optimized thresholds:  0.800

Test custom mean F1:
    Default thresholds:   0.756
    Optimized thresholds:  0.776

Evaluation used IoU = 0.50 and axis-aligned bounding
boxes converted from the dataset's polygon annotations.

IMPORTANT LIMITATIONS
---------------------
1. These F1 values are custom evaluation results,
   not official mAP scores.
2. Threshold optimization was performed on the validation set.
3. The test set was also evaluated earlier in development;
   do not describe it as a completely untouched benchmark.
4. The dataset contains synthetic/artificial defects.
   Real PCB board validation is still required.
5. Do not assume the model supports the old six-class
   label mapping in the existing application.

INTEGRATION NOTES
-----------------
The application should:
1. Load best.pt.
2. Read the model's class names in the exact order above.
3. Apply the corresponding per-class confidence threshold
   from best_thresholds.json.
4. Preserve the existing API response format where possible.
5. Update frontend labels and tests for all nine classes.

A single global confidence threshold of 0.25 does not
reproduce the optimized per-class threshold behavior.