const { fetchQuestionsFromSheet, getTodayTargetQuestions } = require('../Backend/googleSheetService');

async function verifyDailyTarget() {
  console.log('Fetching subject question banks and applying the backend parser...\n');

  const allQuestions = await fetchQuestionsFromSheet(true);
  const subjectCounts = {
    Physics: allQuestions.filter(q => q.subject === 'Physics').length,
    Chemistry: allQuestions.filter(q => q.subject === 'Chemistry').length,
    Mathematics: allQuestions.filter(q => q.subject === 'Mathematics').length
  };

  for (const [subject, count] of Object.entries(subjectCounts)) {
    if (count === 0) {
      throw new Error(`No valid ${subject} questions were parsed from the Google Sheet.`);
    }
    console.log(`${subject}: ${count} questions parsed`);
  }

  const target = await getTodayTargetQuestions();
  console.log('\nQuestions selected for today:');
  for (const question of target.questions) {
    const correctOption = target._answersMap[question.id];
    if (
      !question.question.trim() ||
      question.options.length !== 4 ||
      question.options.some(option => !option.trim()) ||
      !Number.isInteger(correctOption) ||
      correctOption < 0 ||
      correctOption > 3
    ) {
      throw new Error(`Invalid question data for ${question.id}.`);
    }

    console.log(`\n[${question.subject}] ${question.question}`);
    question.options.forEach((option, index) => {
      console.log(`  ${String.fromCharCode(65 + index)}${index === correctOption ? ' (correct)' : ''}: ${option}`);
    });
  }

  if (target.questions.length !== 3) {
    throw new Error(`Expected 3 daily questions; received ${target.questions.length}.`);
  }
  console.log('\nDaily Target question parsing and selection passed.');
}

verifyDailyTarget().catch(error => {
  console.error('Daily Target verification failed:', error);
  process.exitCode = 1;
});
