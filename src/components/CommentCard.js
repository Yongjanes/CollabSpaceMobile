import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const getCommentSource = (comment) => comment?.comment || comment;

const getRelativeTime = (dateValue) => {
  if (!dateValue) return '';
  const timestamp = new Date(dateValue).getTime();
  if (Number.isNaN(timestamp)) return '';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return 'just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} min ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} day ago${diffDays > 1 ? 's' : ''}`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks} week ago${diffWeeks > 1 ? 's' : ''}`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} month ago${diffMonths > 1 ? 's' : ''}`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears} year ago${diffYears > 1 ? 's' : ''}`;
};

const getCommentUserId = (comment) =>
  (typeof getCommentSource(comment)?.user === 'string' ? getCommentSource(comment).user : null) ||
  (typeof getCommentSource(comment)?.author === 'string' ? getCommentSource(comment).author : null) ||
  (typeof getCommentSource(comment)?.createdBy === 'string' ? getCommentSource(comment).createdBy : null) ||
  (typeof getCommentSource(comment)?.commentedBy === 'string' ? getCommentSource(comment).commentedBy : null) ||
  (typeof getCommentSource(comment)?.authorId === 'string' ? getCommentSource(comment).authorId : null) ||
  getCommentSource(comment)?.user?._id ||
  getCommentSource(comment)?.user?.id ||
  getCommentSource(comment)?.author?._id ||
  getCommentSource(comment)?.author?.id ||
  getCommentSource(comment)?.createdBy?._id ||
  getCommentSource(comment)?.createdBy?.id ||
  getCommentSource(comment)?.commentedBy?._id ||
  getCommentSource(comment)?.commentedBy?.id ||
  getCommentSource(comment)?.authorId?._id ||
  getCommentSource(comment)?.authorId?.id ||
  getCommentSource(comment)?.userId ||
  getCommentSource(comment)?.authorId ||
  getCommentSource(comment)?.createdById ||
  getCommentSource(comment)?.commentedById ||
  null;

const getAuthorName = (comment, currentUser) => {
  const source = getCommentSource(comment);
  const mappedName =
    source?.authorId?.name ||
    source?.user?.name ||
    source?.author?.name ||
    source?.createdBy?.name ||
    source?.commentedBy?.name ||
    source?.userName ||
    source?.authorName ||
    source?.createdByName ||
    source?.commentedByName ||
    source?.user?.email ||
    source?.author?.email ||
    null;

  if (mappedName) return mappedName;

  const commentUserId = getCommentUserId(comment);
  const currentUserId =
    currentUser?._id ||
    currentUser?.id ||
    currentUser?.user?._id ||
    currentUser?.user?.id ||
    null;
  if (commentUserId && currentUserId && String(commentUserId) === String(currentUserId)) {
    return currentUser?.name || currentUser?.email || 'You';
  }

  return 'User';
};

const getInitial = (name) => {
  const trimmed = String(name || '').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : 'U';
};

const CommentCard = ({ comment, currentUser }) => {
  const source = getCommentSource(comment);
  const authorName = getAuthorName(comment, currentUser);
  const content = source?.content || source?.text || '';
  const initial = getInitial(authorName);
  const createdAt =
    source?.createdAt ||
    source?.created_at ||
    source?.timestamp ||
    source?.commentedAt ||
    source?.createdOn ||
    null;
  const relativeTime = getRelativeTime(createdAt);

  return (
    <View style={styles.container}>
      <View style={styles.avatarCircle}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
      <View style={styles.contentArea}>
        <View style={styles.metaRow}>
          <Text style={styles.authorText}>{authorName}</Text>
          {relativeTime ? <Text style={styles.timeText}>{relativeTime}</Text> : null}
        </View>
        <Text style={styles.commentText}>{content}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  contentArea: {
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  authorText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  commentText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
  },
});

export default CommentCard;
