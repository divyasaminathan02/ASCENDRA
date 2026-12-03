import { z } from 'zod';
import { EnglishTestResult } from '../../models/index.js';
import { generateStructuredJson } from './geminiClient.js';
import { PROMPT_TEMPLATES } from './promptTemplates.js';

export const ENGLISH_TEST_TEMPLATE = {
  notice:
    'All ASCENDRA English scores are practice indicators to help you prepare for interviews—not certified proficiency scores.',
  grammar: [
    {
      id: 'g1',
      prompt: 'Choose the grammatically correct sentence:',
      options: [
        'Neither the manager nor the engineers was ready for the outage.',
        'Neither the manager nor the engineers were ready for the outage.',
        'Neither the manager nor the engineers has ready for the outage.',
        'Neither the manager or the engineers were ready for the outage.',
      ],
      correctAnswer: 'Neither the manager nor the engineers were ready for the outage.',
    },
    {
      id: 'g2',
      prompt: 'Fill in the blank: She has been working on this API ___ Monday morning.',
      options: ['for', 'since', 'from', 'by'],
      correctAnswer: 'since',
    },
    {
      id: 'g3',
      prompt: 'Choose the correct article: He gave ___ honest overview of the system bottleneck.',
      options: ['a', 'an', 'the', 'no article'],
      correctAnswer: 'an',
    },
    {
      id: 'g4',
      prompt: 'Identify the correct tense: By the time the demo starts, we ___ the caching layer.',
      options: ['will finish', 'will have finished', 'finished', 'are finishing'],
      correctAnswer: 'will have finished',
    },
  ],
  vocabulary: [
    {
      id: 'v1',
      prompt: 'Choose the closest synonym for "mitigate" in engineering contexts:',
      options: ['Worsen', 'Reduce', 'Ignore', 'Duplicate'],
      correctAnswer: 'Reduce',
    },
    {
      id: 'v2',
      prompt: 'Choose the antonym of "ambiguous":',
      options: ['Vague', 'Explicit', 'Uncertain', 'Complex'],
      correctAnswer: 'Explicit',
    },
    {
      id: 'v3',
      prompt: 'Best word to complete: "Clear documentation is ___ for smooth team onboarding."',
      options: ['indispensable', 'arbitrary', 'redundant', 'fragile'],
      correctAnswer: 'indispensable',
    },
  ],
  reading: {
    passage:
      'Effective engineering communication is rarely about using complicated terminology. During technical interviews, interviewers evaluate how clearly a candidate explains assumptions, outlines trade-offs, and listens for hints. A structured explanation—starting with a high-level summary before diving into edge cases—consistently outperforms rushed, unstructured answers.',
    questions: [
      {
        id: 'r1',
        prompt: 'According to the passage, what do interviewers value most during explanations?',
        options: [
          'Using complicated terminology',
          'Explaining assumptions, trade-offs, and listening for hints',
          'Skipping high-level summaries',
          'Speaking as quickly as possible',
        ],
        correctAnswer: 'Explaining assumptions, trade-offs, and listening for hints',
      },
      {
        id: 'r2',
        prompt: 'What structure does the passage recommend?',
        options: [
          'Edge cases first, summary last',
          'High-level summary before diving into edge cases',
          'Only writing code without talking',
          'Memorizing textbook definitions',
        ],
        correctAnswer: 'High-level summary before diving into edge cases',
      },
    ],
  },
  writingPrompt:
    'In 80–150 words, explain a technical challenge you faced in a project and how you collaborated to solve it.',
  speakingPrompt:
    'Introduce yourself in 60–90 seconds as if opening a placement interview: share your skills, a favorite project, and the role you are targeting.',
};

const FILLER_WORDS = ['um', 'uh', 'like', 'basically', 'actually', 'literally', 'you know'];

export function analyzeSpeakingIndicators({
  transcript = '',
  durationSeconds = 45,
  pauseCount = 0,
  inputMode = 'typed',
}) {
  const words = String(transcript || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const wordCount = words.length;
  const safeMinutes = Math.max(0.25, (durationSeconds || 45) / 60);
  const wordsPerMinute = Math.round(wordCount / safeMinutes);

  const lower = String(transcript || '').toLowerCase();
  let fillerWordsCount = 0;
  for (const filler of FILLER_WORDS) {
    const matches = lower.match(new RegExp(`\\b${filler}\\b`, 'g'));
    if (matches) fillerWordsCount += matches.length;
  }

  const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean));
  const vocabularyVariety = wordCount > 0 ? Math.min(100, Math.round((uniqueWords.size / wordCount) * 135)) : 0;
  const avgPauseSeconds =
    pauseCount > 0 ? Number(((durationSeconds * 0.15) / pauseCount).toFixed(2)) : 0.8;

  // Practice fluency score based on balanced pace (110-165 WPM ideal) & low filler ratio
  const paceScore =
    wordCount === 0
      ? 0
      : wordsPerMinute >= 100 && wordsPerMinute <= 170
        ? 88
        : wordsPerMinute >= 70
          ? 72
          : 55;
  const fillerPenalty = Math.min(30, fillerWordsCount * 5);
  const fluencyScore = Math.max(0, Math.min(100, Math.round(paceScore - fillerPenalty + vocabularyVariety * 0.1)));

  return {
    wordsPerMinute,
    fillerWordsCount,
    avgPauseSeconds,
    vocabularyVariety,
    inputMode,
    fluencyScore,
  };
}

const writingEvalSchema = z.object({
  writingScore: z.number().min(0).max(100),
  grammarAccuracy: z.number().min(0).max(100),
  vocabularyScore: z.number().min(0).max(100),
  coherenceScore: z.number().min(0).max(100),
  feedback: z.string().min(5),
  recommendations: z.array(z.string()).default([]),
});

export async function evaluateEnglishTest({
  userId,
  collegeId,
  grammarAnswers = {},
  vocabularyAnswers = {},
  readingAnswers = {},
  writingResponse = '',
  speakingTranscript = '',
  speakingDurationSeconds = 45,
  pauseCount = 0,
  inputMode = 'typed',
}) {
  const scoreSection = (items, answers) => {
    if (!items.length) return 0;
    let correct = 0;
    for (const item of items) {
      if (String(answers[item.id] || '').trim() === item.correctAnswer) {
        correct++;
      }
    }
    return Math.round((correct / items.length) * 100);
  };

  const grammarScore = scoreSection(ENGLISH_TEST_TEMPLATE.grammar, grammarAnswers);
  const vocabularyScore = scoreSection(ENGLISH_TEST_TEMPLATE.vocabulary, vocabularyAnswers);
  const readingScore = scoreSection(ENGLISH_TEST_TEMPLATE.reading.questions, readingAnswers);

  const speakingIndicators = analyzeSpeakingIndicators({
    transcript: speakingTranscript,
    durationSeconds: speakingDurationSeconds,
    pauseCount,
    inputMode,
  });

  const writingWords = String(writingResponse || '').trim().split(/\s+/).filter(Boolean).length;
  const writingEval = await generateStructuredJson({
    serviceName: 'english_assessment',
    systemPrompt: PROMPT_TEMPLATES.englishWritingEvaluation.system,
    userPrompt: PROMPT_TEMPLATES.englishWritingEvaluation.user({
      promptTopic: ENGLISH_TEST_TEMPLATE.writingPrompt,
      writingResponse: writingResponse || 'No written response provided.',
      speakingTranscript,
    }),
    schema: writingEvalSchema,
    userId,
    collegeId,
    fallbackFn: () => {
      const baseWrite = writingWords >= 75 ? 80 : writingWords >= 35 ? 68 : writingWords > 0 ? 50 : 0;
      return {
        writingScore: baseWrite,
        grammarAccuracy: grammarScore || baseWrite,
        vocabularyScore: vocabularyScore || baseWrite,
        coherenceScore: baseWrite,
        feedback: `Practice evaluation (${writingWords} written words): ${
          writingWords >= 75
            ? 'Clear length and structure. Keep tightening transitions between problem and outcome.'
            : 'Aim for 80–150 words explaining context, your action, and the measurable result.'
        }`,
        recommendations: [
          'Practice explaining technical decisions using short active-voice sentences.',
          'Reduce filler words ("like", "basically", "um") during spoken practice.',
          'Read passages aloud to keep speaking pace steady around 120–150 WPM.',
        ],
      };
    },
  });

  const writingScore = Math.round(writingEval.data.writingScore);
  const speakingScore = speakingIndicators.fluencyScore;
  const overallScore = Math.round(
    (grammarScore + vocabularyScore + readingScore + writingScore + speakingScore) / 5
  );

  const cefrLevel =
    overallScore >= 88
      ? 'C1'
      : overallScore >= 75
        ? 'B2'
        : overallScore >= 60
          ? 'B1'
          : 'A2';

  const result = await EnglishTestResult.create({
    collegeId,
    userId,
    isPracticeAssessment: true,
    cefrLevel,
    overallScore,
    grammarScore,
    vocabularyScore,
    readingScore,
    writingScore,
    fluencyScore: speakingScore,
    pronunciationScore: Math.min(100, Math.round((speakingScore + speakingIndicators.vocabularyVariety) / 2)),
    speakingIndicators,
    writingPrompt: ENGLISH_TEST_TEMPLATE.writingPrompt,
    writingResponse,
    speakingPrompt: ENGLISH_TEST_TEMPLATE.speakingPrompt,
    speakingTranscript,
    promptTopic: ENGLISH_TEST_TEMPLATE.speakingPrompt,
    feedback: `${writingEval.data.feedback} (Practice assessment only — not a certified English proficiency score.)`,
    recommendations: writingEval.data.recommendations,
    aiMode: writingEval.aiMode,
  });

  return result;
}
