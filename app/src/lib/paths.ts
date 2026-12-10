// Static export cannot enumerate session ids, so per-session pages take their
// ids from the query string instead of the path.
export const practiceUrl = (sessionId: string) => `/practice/?id=${encodeURIComponent(sessionId)}`;
export const resultsUrl = (sessionId: string) => `/results/?id=${encodeURIComponent(sessionId)}`;
export const reviewUrl = (sessionId: string, questionId: string) => `/review/?id=${encodeURIComponent(sessionId)}&q=${encodeURIComponent(questionId)}`;
export const noteUrl = (sessionId: string, questionId: string) => `/notes/view/?id=${encodeURIComponent(sessionId)}&q=${encodeURIComponent(questionId)}`;
