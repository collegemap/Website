# JEE Mock Test Hints & Solutions Upload Guide

This guide explains how educators and mentors can prepare, format, and upload hints and solutions for JEE mock test questions without needing any AI API keys.

---

## 1. Template Files Available
Two pre-formatted template files are available in this directory:
- **Excel Spreadsheet**: `public/tests/hints_and_solutions_template.xlsx`
- **CSV Spreadsheet**: `public/tests/hints_and_solutions_template.csv`

---

## 2. Column Format

| Column Header | Required? | Example Value | Description |
| :--- | :---: | :--- | :--- |
| **`Paper ID`** | Recommended | `jee-main-2024-1st-feb-shift-1` or `*` | The folder or test name. Use `*` if the question applies across multiple tests or chapter practice. |
| **`Subject`** | **Yes** | `Physics` / `Chemistry` / `Mathematics` | The subject section. |
| **`Question Number`** | **Yes** | `1`, `2`, `3` ... | The question sequence number in that subject. |
| **`Question ID`** | Optional | `physics-1` or `chem_1` | The internal question identifier (if known). |
| **`Hint 1 (Concept)`** | **Yes** | *"Conservation of Angular Momentum applies..."* | **Level 1**: Core theorem, law, or concept without giving away the answer. |
| **`Hint 2 (Setup)`** | **Yes** | *"$L_i = L_f \implies I_1 \omega_1 = I_2 \omega_2$"* | **Level 2**: The mathematical equation or boundary relation to write down. |
| **`Hint 3 (Common Trap)`** | Optional | *"Forgetting to square the radius in $I = mr^2$."* | **Level 3**: Why students often get this question wrong or pick distractors. |
| **`Detailed Solution`** | Optional | *"Step 1: Write down...\nStep 2: Solve for v..."* | **Level 4**: Complete step-by-step written solution for students who remain stuck. |

---

## 3. How to Upload When New Questions Are Created

### Option A: Via Command Line (Fastest)
Whenever you create or edit an Excel sheet with hints:
```bash
cd CollegeMap
node scripts/importHintsExcel.js path/to/your_hints.xlsx
```
The script will validate, parse, and save all hints into `Backend/data/hintsStore.json`.

### Option B: Via HTTP API
You can send the sheet or JSON rows to the backend endpoint:
```http
POST /api/cbt/upload-hints
Content-Type: application/json

{
  "fileBase64": "<base64-string-of-xlsx>"
}
```
Or send rows directly:
```json
{
  "rows": [
    {
      "Paper ID": "jee-main-2026-21-jan-shift-1",
      "Subject": "Physics",
      "Question Number": 1,
      "Hint 1 (Concept)": "Kinematics: Velocity is the time derivative of displacement.",
      "Hint 2 (Setup)": "Differentiate x(t) = 3t^2 - 4t with respect to t.",
      "Hint 3 (Common Trap)": "Integrating instead of differentiating.",
      "Detailed Solution": "v = dx/dt = 6t - 4. At t = 2s, v = 8 m/s."
    }
  ]
}
```

---

## 4. How Students Experience the Hints
In the test analysis and dashboard breakdown, for any question answered incorrectly:
1. Student clicks **"💡 Need a Hint to Solve?"**
2. **Step 1 (Core Concept)** is revealed.
3. If still stuck, they click **"Reveal Mathematical Setup →"** to see **Step 2**.
4. If still unsure, they click **"Reveal Trap Analysis →"** to see **Step 3**.
5. If a **Detailed Solution** was provided in the Excel sheet, a **"📖 View Detailed Step-by-Step Solution"** button unlocks as the final step.

