# Daily Target Google Sheets writer setup

The Daily Target backend reads questions from the published CSV tabs. Your
existing `Code.gs` already marks Form-selected questions as used and sets their
`DateUsed` cell in `generateDailyQuiz()`. Keep that code. To also let the app
mark its selected questions, add the writer endpoint below to the same
spreadsheet-bound Apps Script project.

1. Open the spreadsheet-bound Apps Script project containing your existing
   `Code.gs`. Do **not** replace that file or remove your triggers.
2. Add a new script file (for example `DailyTargetWriter.gs`) and copy the
   contents of `googleSheetWriter.gs` into it. If you prefer to keep one file,
   append its `doPost` and `jsonResponse` functions to `Code.gs`; make sure the
   project has only one `doPost` function.
3. In **Project Settings > Script Properties**, add
   `DAILY_TARGET_WRITER_TOKEN` with a long, random secret. Keep your existing
   `FORM_ID` property.
4. Choose **Deploy > New deployment > Web app**. Set **Execute as** to your
   account and grant access to **Anyone**. The writer checks the shared secret
   and only updates rows/columns sent by the backend.
5. Add these backend environment variables and redeploy the backend:
   - `DAILY_TARGET_SHEET_WRITER_URL`: the deployed web app URL.
   - `DAILY_TARGET_SHEET_WRITER_TOKEN`: the same secret as the script property.

When the backend selects today's three questions, it writes `TRUE` in each
question's existing Used column and the date (`M/D/YYYY`) in the cell directly
to its right. The app can also recognize the Form-generated rows because your
question-bank tabs already have `Used` and `DateUsed` columns.

In your existing `generateDailyQuiz()` code, optionally make the Form-generated
date string format explicit by replacing:

```js
.setValue(new Date());
```

with:

```js
.setValue(Utilities.formatDate(new Date(), 'Asia/Kolkata', 'M/d/yyyy'));
```

This keeps Form-generated dates in the same format the app uses to identify
the current day's questions.
