import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  ScrollView,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addTaskComment,
  deleteTask,
  getCurrentUser,
  getTaskComments,
  getTaskDetails,
  updateTask,
} from '../services/authApi';
import CommentCard from '../components/CommentCard';

const statusColorMap = {
  todo: { background: '#e0f2fe', text: '#075985' },
  'in-progress': { background: '#fef3c7', text: '#92400e' },
  done: { background: '#dcfce7', text: '#166534' },
};

const TaskDetailScreen = ({ navigation, route }) => {
  const taskId = route.params?.taskId || null;
  const userRole = String(route.params?.userRole || '').toLowerCase();
  const isViewer = userRole === 'viewer';

  const [task, setTask] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(taskId));
  const [errorText, setErrorText] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('todo');
  const [commentInput, setCommentInput] = useState('');
  const [comments, setComments] = useState([]);
  const [isCommentsLoading, setIsCommentsLoading] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [isDeletingTask, setIsDeletingTask] = useState(false);
  const [commentErrorText, setCommentErrorText] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTaskDetails = useCallback(
    async ({ showLoader = true } = {}) => {
      if (!taskId) {
        setIsLoading(false);
        setErrorText('Task not found');
        return;
      }

      try {
        if (showLoader) {
          setIsLoading(true);
        }
        const response = await getTaskDetails(taskId);
        const data = response?.data ?? response;
        setTask(data);
        const fetchedStatus = String(data?.status || 'todo').toLowerCase();
        setSelectedStatus(
          fetchedStatus === 'in-progress' || fetchedStatus === 'done' ? fetchedStatus : 'todo'
        );
        setErrorText('');
      } catch (error) {
        const message = error?.message || 'Failed to fetch task details';
        setErrorText(message);
      } finally {
        if (showLoader) {
          setIsLoading(false);
        }
      }
    },
    [taskId]
  );

  const loadComments = useCallback(async () => {
    if (!taskId) return;
    try {
      setIsCommentsLoading(true);
      const response = await getTaskComments(taskId, 1, 100);
      const data = response?.data ?? response;
      const commentListRaw = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.comments)
          ? data.comments
          : Array.isArray(data)
            ? data
            : [];
      const commentList = commentListRaw.map(item => item?.comment || item);
      setComments(commentList);
      setCommentErrorText('');
    } catch (error) {
      setCommentErrorText(error?.message || 'Failed to fetch comments');
      setComments([]);
    } finally {
      setIsCommentsLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadTaskDetails();
  }, [loadTaskDetails]);

  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const response = await getCurrentUser();
        const data = response?.data ?? response;
        const user = data?.user ?? data?.profile ?? data;
        setCurrentUser(user || null);
      } catch (error) {
        console.log('Failed to fetch current user for comments:', error?.message || error);
      }
    };

    loadCurrentUser();
  }, []);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const title = task?.title || task?.name || 'Untitled Task';
  const description = task?.description || 'No description';
  const rawStatus = String(task?.status || 'todo').toLowerCase();
  const status = rawStatus === 'in-progress' || rawStatus === 'done' ? rawStatus : 'todo';
  const statusStyle = statusColorMap[status];
  const createdBy =
    task?.createdBy?.name ||
    task?.creator?.name ||
    task?.createdBy?.email ||
    task?.creator?.email ||
    task?.createdBy?.id ||
    task?.creator?.id ||
    task?.createdBy ||
    task?.creator ||
    'Unknown';
  const createdAtRaw = task?.createdAt || task?.created_at || task?.creationDate || null;
  const createdAtText = createdAtRaw ? new Date(createdAtRaw).toLocaleString() : 'Unknown';
  const statusOptions = ['todo', 'in-progress', 'done'];

  const handleStatusUpdate = async () => {
    if (!taskId || !task || isUpdatingStatus) return;
    if (isViewer) {
      setErrorText('Viewers cannot update tasks');
      return;
    }
    if (selectedStatus === status) return;

    try {
      setIsUpdatingStatus(true);
      const response = await updateTask(taskId, { status: selectedStatus });
      const data = response?.data ?? response;
      setTask(data);
      const updatedStatus = String(data?.status || 'todo').toLowerCase();
      setSelectedStatus(
        updatedStatus === 'in-progress' || updatedStatus === 'done' ? updatedStatus : 'todo'
      );
      setErrorText('');
    } catch (error) {
      setErrorText(error?.message || 'Failed to update task status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleAddComment = async () => {
    const trimmedComment = commentInput.trim();
    if (!taskId || !trimmedComment || isPostingComment) return;

    try {
      setIsPostingComment(true);
      await addTaskComment(taskId, trimmedComment);
      setCommentInput('');
      const response = await getTaskComments(taskId, 1, 100);
      const data = response?.data ?? response;
      const commentListRaw = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.comments)
          ? data.comments
          : Array.isArray(data)
            ? data
            : [];
      const commentList = commentListRaw.map(item => item?.comment || item);
      setComments(commentList);
      setCommentErrorText('');
    } catch (error) {
      setCommentErrorText(error?.message || 'Failed to post comment');
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        loadTaskDetails({ showLoader: false }),
        loadComments(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [loadComments, loadTaskDetails]);

  const handleDeleteTask = useCallback(() => {
    if (!taskId || isDeletingTask) return;
    if (isViewer) {
      setErrorText('Viewers cannot delete tasks');
      return;
    }

    Alert.alert(
      'Delete Task',
      'Are you sure you want to delete this task? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsDeletingTask(true);
              await deleteTask(taskId);
              navigation.goBack();
            } catch (error) {
              setErrorText(error?.message || 'Failed to delete task');
            } finally {
              setIsDeletingTask(false);
            }
          },
        },
      ]
    );
  }, [isDeletingTask, isViewer, navigation, taskId]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>{'\u2190'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Task Detail</Text>
        {!isViewer ? (
          <TouchableOpacity
            style={styles.deleteIconButton}
            onPress={handleDeleteTask}
            disabled={isDeletingTask}
          >
            {isDeletingTask ? (
              <Text style={styles.deleteLoadingText}>...</Text>
            ) : (
              <View style={styles.trashIcon}>
                <View style={styles.trashLid} />
                <View style={styles.trashBody}>
                  <View style={styles.trashLine} />
                  <View style={styles.trashLine} />
                </View>
              </View>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.placeholder} />
        )}
      </View>

      {isLoading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator size="small" color="#4f46e5" />
        </View>
      ) : errorText && !task ? (
        <View style={styles.stateContainer}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.body}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
        >
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.contentContainer}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                tintColor="#4f46e5"
                colors={['#4f46e5']}
              />
            }
          >
            {errorText ? <Text style={styles.inlineErrorText}>{errorText}</Text> : null}

            <Text style={styles.label}>Title</Text>
            <Text style={styles.title}>{title}</Text>

            <Text style={styles.label}>Description</Text>
            <Text style={styles.description}>{description}</Text>

            <Text style={styles.label}>Status</Text>
            <View style={[styles.statusBadge, { backgroundColor: statusStyle.background }]}>
              <Text style={[styles.statusText, { color: statusStyle.text }]}>{status}</Text>
            </View>
            <View style={styles.statusActions}>
              {statusOptions.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.statusActionButton,
                    option === selectedStatus && styles.statusActionButtonActive,
                    (isViewer || isUpdatingStatus) && styles.statusActionButtonDisabled,
                  ]}
                  onPress={() => setSelectedStatus(option)}
                  disabled={isViewer || isUpdatingStatus}
                >
                  <Text
                    style={[
                      styles.statusActionText,
                      option === selectedStatus && styles.statusActionTextActive,
                    ]}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {selectedStatus !== status ? (
              <TouchableOpacity
                style={[
                  styles.saveButton,
                  (isViewer || isUpdatingStatus) && styles.saveButtonDisabled,
                ]}
                onPress={handleStatusUpdate}
                disabled={isViewer || isUpdatingStatus}
              >
                <Text style={styles.saveButtonText}>
                  {isUpdatingStatus ? 'Saving...' : 'Save Changes'}
                </Text>
              </TouchableOpacity>
            ) : null}
            {isUpdatingStatus ? <ActivityIndicator size="small" color="#4f46e5" style={styles.updatingLoader} /> : null}
            {isViewer ? <Text style={styles.inlineHint}>Viewer role cannot change progress.</Text> : null}
            <Text style={styles.label}>Created By</Text>
            <Text style={styles.metaText}>{String(createdBy)}</Text>

            <Text style={styles.label}>Created On</Text>
            <Text style={styles.metaText}>{createdAtText}</Text>
            <View style={styles.commentsSection}>
              <Text style={styles.commentsTitle}>Comments</Text>

              <View style={styles.commentsList}>
                {commentErrorText ? <Text style={styles.commentErrorText}>{commentErrorText}</Text> : null}
                {isCommentsLoading ? (
                  <ActivityIndicator size="small" color="#4f46e5" style={styles.commentsLoader} />
                ) : comments.length > 0 ? (
                  comments.map((comment, index) => (
                    <CommentCard
                      key={comment?._id ?? comment?.id ?? `comment-${index}`}
                      comment={comment}
                      currentUser={currentUser}
                    />
                  ))
                ) : (
                  <Text style={styles.emptyCommentsText}>No comments yet</Text>
                )}
              </View>
            </View>
          </ScrollView>

          <View style={styles.commentComposerFixed}>
            <TextInput
              style={styles.commentInput}
              placeholder="Write a comment..."
              placeholderTextColor="#94a3b8"
              value={commentInput}
              onChangeText={setCommentInput}
              multiline
            />
            <TouchableOpacity
              style={[
                styles.postCommentButton,
                (!commentInput.trim() || isPostingComment) && styles.postCommentButtonDisabled,
              ]}
              onPress={handleAddComment}
              disabled={!commentInput.trim() || isPostingComment}
            >
              <Text style={styles.postCommentButtonText}>{isPostingComment ? 'Posting...' : 'Post'}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  backButtonText: {
    color: '#4f46e5',
    fontSize: 16,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  placeholder: {
    width: 60,
  },
  deleteIconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fee2e2',
  },
  deleteLoadingText: {
    fontSize: 14,
    color: '#dc2626',
    fontWeight: '700',
  },
  trashIcon: {
    width: 14,
    alignItems: 'center',
  },
  trashLid: {
    width: 12,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#dc2626',
    marginBottom: 1,
  },
  trashBody: {
    width: 10,
    height: 10,
    borderWidth: 1.4,
    borderColor: '#dc2626',
    borderTopWidth: 1.4,
    borderRadius: 2,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingHorizontal: 1,
  },
  trashLine: {
    width: 1.2,
    height: 5.5,
    borderRadius: 1,
    backgroundColor: '#dc2626',
  },
  content: {
    padding: 20,
  },
  body: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 90,
  },
  label: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0f172a',
  },
  description: {
    fontSize: 16,
    color: '#334155',
    lineHeight: 22,
  },
  metaText: {
    fontSize: 15,
    color: '#334155',
    lineHeight: 20,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#ef4444',
    fontWeight: '600',
    textAlign: 'center',
  },
  inlineErrorText: {
    fontSize: 13,
    color: '#dc2626',
    marginBottom: 8,
  },
  statusActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  statusActionButton: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#ffffff',
  },
  statusActionButtonActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  statusActionButtonDisabled: {
    opacity: 0.6,
  },
  statusActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  statusActionTextActive: {
    color: '#ffffff',
  },
  updatingLoader: {
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  inlineHint: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 8,
  },
  saveButton: {
    marginTop: 12,
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  commentsSection: {
    marginTop: 22,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  commentsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 10,
  },
  commentsList: {
    gap: 8,
  },
  emptyCommentsText: {
    fontSize: 13,
    color: '#64748b',
    fontStyle: 'italic',
  },
  commentErrorText: {
    fontSize: 13,
    color: '#dc2626',
  },
  commentsLoader: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  commentComposerFixed: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  commentInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#ffffff',
    textAlignVertical: 'top',
  },
  postCommentButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  postCommentButtonDisabled: {
    opacity: 0.55,
  },
  postCommentButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default TaskDetailScreen;
