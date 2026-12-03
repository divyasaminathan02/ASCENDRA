export function serializeUser(userDoc) {
  if (!userDoc) return null;
  const user = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;
  const college =
    user.collegeId && typeof user.collegeId === 'object' && user.collegeId.name
      ? {
          id: user.collegeId._id?.toString(),
          name: user.collegeId.name,
          code: user.collegeId.code,
          city: user.collegeId.city,
          isSample: Boolean(user.collegeId.isSample),
        }
      : { id: user.collegeId?.toString() };

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    collegeId: college.id,
    college,
    avatarUrl: user.avatarUrl || '',
    department: user.department || '',
    graduationYear: user.graduationYear || null,
    cgpa: user.cgpa ?? null,
    bio: user.bio || '',
    skills: user.skills || [],
    targetRoles: user.targetRoles || [],
    links: {
      linkedin: user.links?.linkedin || '',
      github: user.links?.github || '',
      portfolio: user.links?.portfolio || '',
      leetcode: user.links?.leetcode || '',
    },
    themePreference: user.themePreference || 'system',
    readinessScore: user.readinessScore ?? 0,
    isEmailVerified: Boolean(user.isEmailVerified),
    isSample: Boolean(user.isSample),
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt,
  };
}
