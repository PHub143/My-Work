export const LEARNING_FALLBACK_ROUTE = '/learning/home';
export const ADMIN_FALLBACK_ROUTE = '/';

export const STUDENT_LOGIN_ROUTE = '/login';
export const ADMIN_LOGIN_ROUTE = '/bossin';

export const isLearningPath = (path = '') => path.startsWith('/learning');

// The YouTube library is open to students but is not part of Study.
const isYouTubePath = (path = '') => path.startsWith('/youtube');

export const canRoleAccessPath = (user, path, { isAdmin, isStudent }) => {
  if (isAdmin(user)) return true;
  if (isLearningPath(path) || isYouTubePath(path)) return isStudent(user);
  return false;
};
