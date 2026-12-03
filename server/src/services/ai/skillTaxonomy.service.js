import { z } from 'zod';
import { generateStructuredJson } from './geminiClient.js';
import { PROMPT_TEMPLATES } from './promptTemplates.js';

export const SKILL_TAXONOMY = [
  // Programming
  { canonical: 'C', category: 'Programming', aliases: ['c language', 'ansi c'] },
  { canonical: 'C++', category: 'Programming', aliases: ['cpp', 'c plus plus', 'c++17', 'c++20'] },
  { canonical: 'Java', category: 'Programming', aliases: ['core java', 'java 8', 'java 17', 'jdk'] },
  { canonical: 'Python', category: 'Programming', aliases: ['python3', 'py'] },
  { canonical: 'JavaScript', category: 'Programming', aliases: ['js', 'ecmascript', 'es6', 'es2022'] },
  { canonical: 'TypeScript', category: 'Programming', aliases: ['ts'] },

  // Frontend
  { canonical: 'HTML', category: 'Frontend', aliases: ['html5'] },
  { canonical: 'CSS', category: 'Frontend', aliases: ['css3', 'flexbox', 'grid'] },
  { canonical: 'React', category: 'Frontend', aliases: ['reactjs', 'react.js', 'react 18'] },
  { canonical: 'Angular', category: 'Frontend', aliases: ['angularjs', 'angular 2+'] },
  { canonical: 'Vue', category: 'Frontend', aliases: ['vuejs', 'vue.js', 'vue 3'] },
  { canonical: 'Tailwind CSS', category: 'Frontend', aliases: ['tailwind', 'tailwindcss'] },

  // Backend
  { canonical: 'Node.js', category: 'Backend', aliases: ['node', 'nodejs'] },
  { canonical: 'Express', category: 'Backend', aliases: ['expressjs', 'express.js'] },
  { canonical: 'Spring Boot', category: 'Backend', aliases: ['springboot', 'spring'] },
  { canonical: 'REST APIs', category: 'Backend', aliases: ['rest', 'restful', 'rest api', 'restful apis'] },

  // Databases
  { canonical: 'MongoDB', category: 'Databases', aliases: ['mongo', 'mongoose'] },
  { canonical: 'MySQL', category: 'Databases', aliases: ['my sql'] },
  { canonical: 'PostgreSQL', category: 'Databases', aliases: ['postgres', 'psql'] },
  { canonical: 'SQL', category: 'Databases', aliases: ['structured query language', 'tsql', 'plsql'] },

  // AI/ML
  { canonical: 'Machine Learning', category: 'AI/ML', aliases: ['ml', 'scikit-learn', 'sklearn'] },
  { canonical: 'Deep Learning', category: 'AI/ML', aliases: ['dl', 'neural networks', 'pytorch', 'tensorflow'] },
  { canonical: 'NLP', category: 'AI/ML', aliases: ['natural language processing'] },
  { canonical: 'LLMs', category: 'AI/ML', aliases: ['llm', 'large language models', 'gemini', 'gpt'] },
  { canonical: 'RAG', category: 'AI/ML', aliases: ['retrieval augmented generation', 'retrieval-augmented generation'] },
  { canonical: 'Embeddings', category: 'AI/ML', aliases: ['vector embeddings', 'semantic embeddings'] },
  { canonical: 'Prompt Engineering', category: 'AI/ML', aliases: ['prompting', 'prompt design'] },

  // Data
  { canonical: 'Pandas', category: 'Data', aliases: ['pandas'] },
  { canonical: 'NumPy', category: 'Data', aliases: ['numpy'] },
  { canonical: 'Power BI', category: 'Data', aliases: ['powerbi'] },
  { canonical: 'Tableau', category: 'Data', aliases: ['tableau'] },
  { canonical: 'Statistics', category: 'Data', aliases: ['probability and statistics', 'statistical analysis'] },

  // Core CS
  { canonical: 'DBMS', category: 'Core CS', aliases: ['database management systems', 'rdbms'] },
  { canonical: 'Operating Systems', category: 'Core CS', aliases: ['os', 'linux internals'] },
  { canonical: 'Computer Networks', category: 'Core CS', aliases: ['cn', 'tcp/ip', 'networking'] },
  { canonical: 'OOP', category: 'Core CS', aliases: ['oops', 'object oriented programming', 'object-oriented programming'] },
  { canonical: 'Computer Architecture', category: 'Core CS', aliases: ['coa', 'computer organization'] },

  // DSA
  { canonical: 'Arrays', category: 'DSA', aliases: ['array', 'two pointers', 'sliding window'] },
  { canonical: 'Strings', category: 'DSA', aliases: ['string manipulation', 'pattern matching'] },
  { canonical: 'Hashing', category: 'DSA', aliases: ['hash map', 'hashmap', 'hash table'] },
  { canonical: 'Linked Lists', category: 'DSA', aliases: ['linked list', 'doubly linked list'] },
  { canonical: 'Trees', category: 'DSA', aliases: ['binary tree', 'bst', 'binary search tree'] },
  { canonical: 'Graphs', category: 'DSA', aliases: ['graph', 'bfs', 'dfs', 'dijkstra', 'topological sort'] },
  { canonical: 'Recursion', category: 'DSA', aliases: ['backtracking'] },
  { canonical: 'Dynamic Programming', category: 'DSA', aliases: ['dp', 'memoization'] },
];

const ALIAS_TO_CANONICAL = new Map();
for (const entry of SKILL_TAXONOMY) {
  ALIAS_TO_CANONICAL.set(entry.canonical.toLowerCase(), entry);
  for (const alias of entry.aliases) {
    ALIAS_TO_CANONICAL.set(alias.toLowerCase(), entry);
  }
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findTermEvidence(text, term) {
  const escaped = escapeRegex(term);
  // Boundary check that handles C++, C, Node.js cleanly
  const pattern = new RegExp(`(?:^|[^a-zA-Z0-9_])(${escaped})(?=$|[^a-zA-Z0-9_])`, 'i');
  const match = pattern.exec(text);
  if (!match) return null;

  const start = Math.max(0, match.index - 20);
  const end = Math.min(text.length, match.index + match[0].length + 25);
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

export function normalizeSkillName(rawSkill) {
  const cleaned = String(rawSkill || '').trim();
  if (!cleaned) return null;
  const entry = ALIAS_TO_CANONICAL.get(cleaned.toLowerCase());
  return entry ? entry.canonical : cleaned;
}

export function normalizeSkillList(skills = []) {
  const seen = new Set();
  const result = [];
  for (const raw of skills) {
    const canonical = normalizeSkillName(raw);
    if (!canonical) continue;
    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(canonical);
    }
  }
  return result;
}

export function extractSkillsDeterministic(text = '') {
  const sourceText = String(text || '');
  if (!sourceText.trim()) return [];

  const detected = new Map();

  for (const entry of SKILL_TAXONOMY) {
    const terms = [entry.canonical, ...entry.aliases];
    for (const term of terms) {
      // Avoid noisy single-letter 'C' false positives unless followed/preceded cleanly
      if (term.toLowerCase() === 'c') {
        const cMatch = /(?:^|[\s,/(;|])(C)(?=[\s,/);|.]|$)/.exec(sourceText);
        if (!cMatch) continue;
        detected.set(entry.canonical, {
          canonical: entry.canonical,
          category: entry.category,
          confidence: 0.9,
          evidence: sourceText.slice(Math.max(0, cMatch.index - 15), cMatch.index + 20).trim(),
          method: 'deterministic',
        });
        break;
      }

      const evidence = findTermEvidence(sourceText, term);
      if (evidence) {
        detected.set(entry.canonical, {
          canonical: entry.canonical,
          category: entry.category,
          confidence: 1,
          evidence,
          method: 'deterministic',
        });
        break;
      }
    }
  }

  return Array.from(detected.values());
}

const ambiguousSchema = z.object({
  skills: z
    .array(
      z.object({
        canonical: z.string().min(1),
        category: z.string().min(1),
        confidence: z.number().min(0).max(1),
        evidence: z.string().min(1),
      })
    )
    .default([]),
});

export async function extractSkillsHybrid({
  text,
  userId,
  collegeId,
  allowGemini = true,
}) {
  const deterministic = extractSkillsDeterministic(text);
  const seenLower = new Set(deterministic.map((s) => s.canonical.toLowerCase()));

  if (!allowGemini || !text || text.trim().length < 40) {
    return { skills: deterministic, aiMode: 'deterministic' };
  }

  const res = await generateStructuredJson({
    serviceName: 'skill_extraction',
    systemPrompt: PROMPT_TEMPLATES.ambiguousSkills.system,
    userPrompt: PROMPT_TEMPLATES.ambiguousSkills.user({
      text,
      alreadyDetected: deterministic.map((d) => d.canonical),
    }),
    schema: ambiguousSchema,
    userId,
    collegeId,
    fallbackFn: () => ({ skills: [] }),
  });

  const combined = [...deterministic];
  for (const item of res.data.skills || []) {
    const canonical = normalizeSkillName(item.canonical);
    if (!canonical) continue;
    const key = canonical.toLowerCase();
    // Require textual evidence substring match so LLM cannot hallucinate absent skills
    const hasEvidence =
      item.evidence && String(text).toLowerCase().includes(item.evidence.toLowerCase().slice(0, 18));
    if (!seenLower.has(key) && hasEvidence) {
      seenLower.add(key);
      combined.push({
        canonical,
        category: item.category,
        confidence: Math.min(0.95, Math.max(0.4, item.confidence)),
        evidence: item.evidence,
        method: 'gemini',
      });
    }
  }

  return { skills: combined, aiMode: res.aiMode };
}

export function getTaxonomyCatalog() {
  const grouped = {};
  for (const item of SKILL_TAXONOMY) {
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push({
      canonical: item.canonical,
      aliases: item.aliases,
    });
  }
  return grouped;
}
