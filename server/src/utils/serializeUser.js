import { roleToCategory } from '../models/User.js';

export function serializeUser(userDoc, { includePrivate = true } = {}) {
  if (!userDoc) return null;
  const user = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;
  const college =
    user.collegeId && typeof user.collegeId === 'object' && user.collegeId.name
      ? {
          id: user.collegeId._id?.toString(),
          name: user.collegeId.name,
          code: user.collegeId.code,
          city: user.collegeId.city,
          state: user.collegeId.state,
          logoUrl: user.collegeId.logoUrl || '',
          isSample: Boolean(user.collegeId.isSample),
        }
      : user.collegeId
        ? { id: user.collegeId.toString() }
        : null;

  const interestedColleges = Array.isArray(user.interestedCollegeIds)
    ? user.interestedCollegeIds
        .map((c) =>
          c && typeof c === 'object' && c.name
            ? {
                id: c._id?.toString(),
                name: c.name,
                code: c.code,
                city: c.city,
                state: c.state,
                logoUrl: c.logoUrl || '',
              }
            : c
              ? { id: c.toString() }
              : null
        )
        .filter(Boolean)
    : [];

  const category = user.userCategory || roleToCategory(user.role);

  return {
    id: user._id.toString(),
    name: user.name,
    ...(includePrivate ? { email: user.email } : {}),
    role: user.role,
    userCategory: category,
    collegeId: college?.id || null,
    college,
    interestedCollegeIds: interestedColleges.map((c) => c.id),
    interestedColleges,
    interestedDegree: user.interestedDegree || '',
    interestedDepartment: user.interestedDepartment || '',
    expectedAdmissionYear: user.expectedAdmissionYear || null,
    avatarUrl: user.avatarUrl || '',
    coverImageUrl: user.coverImageUrl || '',
    headline: user.headline || '',
    location: user.location || '',
    degree: user.degree || '',
    department: user.department || '',
    admissionYear: user.admissionYear || null,
    graduationYear: user.graduationYear || null,
    currentAcademicYear: user.currentAcademicYear || '',
    currentSemester: user.currentSemester || '',
    ...(includePrivate ? { cgpa: user.cgpa ?? null } : {}),
    currentCompany: user.currentCompany || '',
    currentJobRole: user.currentJobRole || '',
    isOpenToMentor: Boolean(user.isOpenToMentor),
    mentorshipTopics: user.mentorshipTopics || [],
    bio: user.bio || '',
    skills: user.skills || [],
    targetRoles: user.targetRoles || [],
    education: user.education || [],
    projects: user.projects || [],
    certifications: user.certifications || [],
    internships: user.internships || [],
    links: {
      linkedin: user.links?.linkedin || '',
      github: user.links?.github || '',
      portfolio: user.links?.portfolio || '',
      leetcode: user.links?.leetcode || '',
    },
    privacySettings: {
      profileVisibility: user.privacySettings?.profileVisibility || 'public',
      showEmailToConnections: Boolean(user.privacySettings?.showEmailToConnections),
      allowMentorshipRequests: user.privacySettings?.allowMentorshipRequests ?? true,
    },
    themePreference: user.themePreference || 'dark',
    readinessScore: user.readinessScore ?? 0,
    isEmailVerified: Boolean(user.isEmailVerified),
    isSample: Boolean(user.isSample),
    ...(includePrivate ? { lastLoginAt: user.lastLoginAt || null } : {}),
    createdAt: user.createdAt,
  };
}
