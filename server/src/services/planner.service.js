export const DSA_TOPIC_META = [
  { key: 'arrays', label: 'Arrays & Strings' },
  { key: 'hashing', label: 'Hashing & Maps' },
  { key: 'linked_lists', label: 'Linked Lists' },
  { key: 'stacks_queues', label: 'Stacks & Queues' },
  { key: 'trees', label: 'Trees & BST' },
  { key: 'graphs', label: 'Graphs & Shortest Path' },
  { key: 'dp', label: 'Dynamic Programming' },
  { key: 'recursion', label: 'Recursion & Backtracking' },
  { key: 'sorting_searching', label: 'Sorting & Binary Search' },
];

export function computeStudyPlanProgress(tasks = []) {
  if (!tasks.length) return 0;
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  return Math.round((doneCount / tasks.length) * 100);
}

export function computeDsaSummary({ questions = [], userProgress = [], assessments = [] }) {
  const statusByQuestion = new Map(
    userProgress.map((entry) => [entry.questionId.toString(), entry.status])
  );

  const assessmentByCategory = new Map();
  for (const item of assessments) {
    const pct = item.maxScore > 0 ? Math.round((item.score / item.maxScore) * 100) : 0;
    assessmentByCategory.set(item.topic.toLowerCase(), pct);
  }

  const topics = DSA_TOPIC_META.map((topic) => {
    const topicQuestions = questions
      .filter((q) => q.dsaTopic === topic.key)
      .map((q) => ({
        id: q._id?.toString() || q.id,
        title: q.title,
        prompt: q.prompt,
        difficulty: q.difficulty,
        companyName: q.companyId?.name || '',
        reportedCount: q.reportedCount || 1,
        tags: q.tags || [],
        status: statusByQuestion.get((q._id || q.id).toString()) || 'todo',
        isSample: Boolean(q.isSample),
      }));

    const totalCount = topicQuestions.length;
    const doneCount = topicQuestions.filter((q) => q.status === 'done').length;
    const inProgressCount = topicQuestions.filter((q) => q.status === 'in_progress').length;
    const completionPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

    const isWeak =
      (totalCount > 0 && completionPercent < 50) ||
      (assessmentByCategory.has(topic.label.toLowerCase()) &&
        assessmentByCategory.get(topic.label.toLowerCase()) < 65);

    return {
      ...topic,
      totalCount,
      doneCount,
      inProgressCount,
      completionPercent,
      isWeak,
      questions: topicQuestions,
    };
  });

  const totalQuestions = topics.reduce((sum, t) => sum + t.totalCount, 0);
  const completedQuestions = topics.reduce((sum, t) => sum + t.doneCount, 0);
  const overallMasteryPercent =
    totalQuestions > 0 ? Math.round((completedQuestions / totalQuestions) * 100) : 0;

  const weakTopics = topics
    .filter((t) => t.isWeak && t.totalCount > 0)
    .sort((a, b) => a.completionPercent - b.completionPercent);

  return {
    overallMasteryPercent,
    totalQuestions,
    completedQuestions,
    topics,
    weakTopics,
  };
}

export function matchRecommendedCompanies({ companies = [], userSkills = [] }) {
  const normalizedSkills = new Set(userSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));

  return companies
    .map((company) => {
      const reqSkills = company.requiredSkills || [];
      const matchedSkills = reqSkills.filter((skill) =>
        normalizedSkills.has(skill.trim().toLowerCase())
      );
      const missingSkills = reqSkills.filter(
        (skill) => !normalizedSkills.has(skill.trim().toLowerCase())
      );
      const matchPercent =
        reqSkills.length > 0
          ? Math.round((matchedSkills.length / reqSkills.length) * 100)
          : normalizedSkills.size > 0
            ? 50
            : 0;

      return {
        id: company._id?.toString() || company.id,
        name: company.name,
        tier: company.tier,
        visitingStatus: company.visitingStatus,
        averagePackageLpa: company.averagePackageLpa,
        rolesOffered: company.rolesOffered || [],
        matchPercent,
        matchedSkills,
        missingSkills,
        isSample: Boolean(company.isSample),
      };
    })
    .sort((a, b) => b.matchPercent - a.matchPercent || b.averagePackageLpa - a.averagePackageLpa);
}
