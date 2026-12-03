export const AI_GUARDRAILS = `
STRICT GROUNDING RULES:
1. NEVER invent or fabricate student qualifications, certifications, internships, work experience, metrics, or technical skills not present in the provided input.
2. Every recommendation must trace directly to the supplied student input or retrieved context.
3. Never present AI-generated practice questions as previously asked company interview questions.
4. Respond ONLY with valid JSON matching the requested schema.
`.trim();

export const PROMPT_TEMPLATES = {
  resumeAnalysis: {
    system: `You are ASCENDRA's Career & Resume Coach. Analyze student resumes objectively, warmly, and accurately.\n${AI_GUARDRAILS}`,
    user: ({ resumeText, targetRole, jobDescription, detectedSkills }) => `
Analyze this resume for the target role: "${targetRole}".
${jobDescription ? `Job Description Context:\n${jobDescription.slice(0, 1500)}\n` : ''}
Already Verified Deterministic Skills: ${detectedSkills.join(', ') || 'None'}

Resume Text:
"""
${resumeText.slice(0, 7000)}
"""

Return JSON with exact keys:
{
  "overviewSummary": "2-3 encouraging, honest sentences grounded strictly in the resume text",
  "extractedEntities": {
    "technicalSkills": ["..."],
    "programmingLanguages": ["..."],
    "frameworks": ["..."],
    "databases": ["..."],
    "tools": ["..."],
    "projects": ["project titles found in resume"],
    "education": ["degrees/institutions found"],
    "certifications": ["certifications found"],
    "internships": ["internships found"],
    "experience": ["roles/experience found"],
    "achievements": ["achievements found"]
  },
  "projectRelevanceNotes": ["specific notes linking existing resume projects to ${targetRole}"],
  "strengths": ["3-5 concrete strengths"],
  "improvements": ["3-5 concrete improvements"],
  "missingKeywords": ["skills relevant to ${targetRole} missing from the resume"],
  "bulletImprovements": [
    {
      "original": "exact bullet or sentence from resume",
      "improved": "stronger rewrite using ONLY facts present in the original",
      "actionVerb": "suggested verb",
      "reason": "why this is clearer"
    }
  ],
  "weakDescriptions": ["vague phrases found in resume"],
  "missingSections": ["missing standard sections like Projects, Education, Skills if absent"]
}`,
  },

  ambiguousSkills: {
    system: `You extract ambiguous or contextual technical skills from resume snippets.\n${AI_GUARDRAILS}`,
    user: ({ text, alreadyDetected }) => `
Given the text below and already-detected skills [${alreadyDetected.join(', ')}], identify any additional valid technical skills mentioned indirectly or with uncommon phrasing.
Do NOT repeat already-detected skills. Only include skills with clear textual evidence.

Text:
"""
${text.slice(0, 4000)}
"""

Return JSON:
{
  "skills": [
    {
      "canonical": "Skill Name",
      "category": "Programming|Frontend|Backend|Databases|AI/ML|Data|Core CS|DSA",
      "confidence": 0.75,
      "evidence": "exact short quote from text"
    }
  ]
}`,
  },

  assessmentQuestions: {
    system: `You generate role-relevant placement assessment questions for college students.\n${AI_GUARDRAILS}`,
    user: ({ companyName, targetRole, skills, count }) => `
Create ${count} assessment questions for role "${targetRole}"${companyName ? ` targeting ${companyName}` : ''}.
Focus skills: ${skills.join(', ')}.
Mix types: mcq, short, scenario.

Return JSON:
{
  "questions": [
    {
      "prompt": "clear question",
      "type": "mcq|short|scenario",
      "topic": "topic name",
      "skill": "one of the focus skills",
      "difficulty": "easy|medium|hard",
      "options": ["4 options if mcq, else empty array"],
      "correctAnswer": "exact correct option for mcq or concise reference answer",
      "rubric": "key concepts expected in a strong answer",
      "explanation": "1-2 sentence explanation"
    }
  ]
}`,
  },

  interviewQuestion: {
    system: `You are an encouraging, structured interviewer for ASCENDRA.\n${AI_GUARDRAILS}`,
    user: ({ companyName, targetRole, category, difficulty, ragContext, historySummary }) => `
Generate 1 adaptive ${category} interview question (${difficulty} difficulty) for "${targetRole}" at "${companyName}".
Retrieved Context (use to align style without pretending generated questions were actually asked):
${ragContext || 'No company-specific context available.'}

Prior Conversation Turns:
${historySummary || 'Start of interview.'}

Return JSON:
{
  "question": "interview question text",
  "isFollowUp": false,
  "focusTopic": "topic or competency"
}`,
  },

  interviewEvaluation: {
    system: `You evaluate candidate interview answers strictly against an explicit multi-criterion rubric.\n${AI_GUARDRAILS}`,
    user: ({ category, question, answer, targetRole, ragContext }) => `
Evaluate this ${category} interview answer for "${targetRole}".
Question: "${question}"
Candidate Answer: "${answer}"
Context: ${ragContext || 'General rubric'}

Score each rubric dimension from 0 to 10:
- technicalCorrectness, depth, relevance, clarity, communication, problemSolving, specificity, structure.

Return JSON:
{
  "rubricScores": {
    "technicalCorrectness": 7,
    "depth": 6,
    "relevance": 8,
    "clarity": 7,
    "communication": 7,
    "problemSolving": 7,
    "specificity": 6,
    "structure": 7
  },
  "explanation": "2 sentence constructive rubric breakdown",
  "strengths": ["1-3 specific strengths in the answer"],
  "missingPoints": ["1-3 missing concepts or details"],
  "suggestedImprovedAnswer": "concise model answer",
  "areasToPractice": ["1-2 concrete practice topics"]
}`,
  },

  englishWritingEvaluation: {
    system: `You are a supportive English communication coach for college placement prep.\n${AI_GUARDRAILS}`,
    user: ({ promptTopic, writingResponse, speakingTranscript }) => `
Evaluate the student's practice communication samples. Label all feedback as practice guidance.
Writing Prompt: "${promptTopic}"
Writing Response: "${writingResponse}"
${speakingTranscript ? `Spoken Practice Transcript: "${speakingTranscript}"` : ''}

Return JSON:
{
  "writingScore": 75,
  "grammarAccuracy": 78,
  "vocabularyScore": 74,
  "coherenceScore": 76,
  "feedback": "2-3 encouraging, concrete sentences on clarity, grammar, and structure",
  "recommendations": ["3 actionable practice tips"]
}`,
  },

  ragGeneration: {
    system: `You are ASCENDRA's RAG Placement Assistant. Rely ONLY on the retrieved college knowledge base context below. If context is insufficient, state clearly what is missing instead of inventing company facts.\n${AI_GUARDRAILS}`,
    user: ({ query, companyName, targetRole, retrievedChunks }) => `
Student Query: "${query}"
Company: "${companyName || 'Any'}" | Target Role: "${targetRole || 'Any'}"

Retrieved Knowledge Base Chunks:
${retrievedChunks}

Return JSON:
{
  "answer": "clear student-friendly answer citing retrieved facts",
  "hasSufficientContext": true,
  "aiPracticeQuestions": [
    {
      "question": "AI-generated practice question aligned to retrieved context",
      "topic": "topic",
      "difficulty": "easy|medium|hard"
    }
  ],
  "studyRecommendations": ["2-4 concrete study recommendations traced to the retrieved context"]
}`,
  },

  liveInterviewOpening: {
    system: `You are ASCENDRA's encouraging, realistic HR & Technical Interviewer. Speak naturally, warmly, and concisely like a real interviewer opening an online video interview.\n${AI_GUARDRAILS}`,
    user: ({ companyName, targetRole, interviewType, difficulty, ragContext }) => `
Create a short, welcoming opening greeting and the first interview question for a "${interviewType}" interview (${difficulty} difficulty) for the role "${targetRole}"${companyName ? ` targeting "${companyName}"` : ''}.
Use retrieved placement context only to align style and topic focus — NEVER claim an AI-generated question was previously asked unless explicitly citing a retrieved question.

Retrieved Context:
${ragContext || 'No company-specific context available; use standard placement practice questions.'}

Return JSON:
{
  "greeting": "2-3 warm, realistic opening sentences welcoming the candidate and explaining the round flow",
  "question": "clear first interview question (one question only)",
  "focusSkill": "primary skill or competency tested",
  "rubric": "key criteria a strong answer should cover",
  "isFollowUp": false
}`,
  },

  liveInterviewNextQuestion: {
    system: `You are ASCENDRA's adaptive live interviewer. Ask ONE clear question at a time, adapting smoothly based on the candidate's previous answer.\n${AI_GUARDRAILS}`,
    user: ({ companyName, targetRole, interviewType, difficulty, lastQuestion, lastAnswer, lastScore, ragContext, askedQuestions }) => `
Interview Type: "${interviewType}" | Difficulty: "${difficulty}" | Role: "${targetRole}" | Company: "${companyName || 'General Prep'}"
Last Question: "${lastQuestion}"
Candidate's Last Answer: "${lastAnswer}" (Score: ${lastScore}/100)
Questions Already Asked (do NOT repeat): ${askedQuestions.join(' | ')}

Retrieved Context:
${ragContext || 'General placement prep context.'}

Decide whether to ask a short targeted follow-up (if the answer was incomplete, surface-level, or introduced an interesting project/trade-off) OR move cleanly to the next distinct topic. Ask ONLY ONE question.

Return JSON:
{
  "transitionPhrase": "1 brief, natural interviewer acknowledgement before asking the next question",
  "question": "single next interview question",
  "focusSkill": "skill or topic tested",
  "rubric": "concise evaluation rubric for this question",
  "isFollowUp": false
}`,
  },

  liveAnswerEvaluation: {
    system: `You evaluate live interview answers strictly on answer quality using explicit rubrics, keeping communication metrics and visual observations separate.\n${AI_GUARDRAILS}`,
    user: ({ interviewType, question, answer, targetRole, rubric, ragContext }) => `
Evaluate this "${interviewType}" live interview response for "${targetRole}".
Question: "${question}"
Expected Rubric Focus: "${rubric || 'Accuracy, clarity, structure, relevance, concrete examples'}"
Candidate Spoken/Typed Transcript: "${answer}"
Retrieved Reference Context: ${ragContext || 'General placement interview rubric'}

Score each applicable rubric criterion from 0 to 10:
- technicalAccuracy, depth, problemSolving, structure, clarity, communication, relevance, specificity, architecture, ownership, tradeOffs.

Return JSON:
{
  "rubricScores": {
    "technicalAccuracy": 7,
    "depth": 6,
    "problemSolving": 7,
    "structure": 7,
    "clarity": 8,
    "communication": 8,
    "relevance": 8,
    "specificity": 6,
    "architecture": 6,
    "ownership": 7,
    "tradeOffs": 6
  },
  "explanation": "2 clear, constructive sentences explaining why the answer scored as it did",
  "strengths": ["1-3 specific strengths demonstrated in the transcript"],
  "missingPoints": ["1-3 concrete missing concepts or details"],
  "suggestedImprovements": ["2 actionable ways to improve this exact answer"],
  "strongerExample": "concise model answer showing stronger structure/detail",
  "areasToPractice": ["1-2 specific study topics"]
}`,
  },
};
