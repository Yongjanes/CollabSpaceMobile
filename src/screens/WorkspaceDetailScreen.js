import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  getWorkspaceMembers,
  deleteWorkspace,
  addMemberToWorkspace,
  leaveWorkspace,
  getCurrentUser,
  removeMemberFromWorkspace,
  createTask,
  getWorkspaceTasks,
} from '../services/authApi';
import TaskCard from '../components/TaskCard';

const WorkspaceDetailScreen = ({ navigation, route }) => {
  const workspace = route.params?.workspace;
  const routeRole = route.params?.role;
  const rawRole =
    routeRole ??
    workspace?.role ??
    workspace?.userRole ??
    workspace?.workspaceRole ??
    workspace?.memberRole ??
    workspace?.workspaceMemberRole ??
    workspace?.membership?.role ??
    workspace?.workspaceMembership?.role;
  const normalizedRole = String(rawRole || '').toLowerCase();
  const role =
    normalizedRole === 'owner' || normalizedRole === 'admin' || normalizedRole === 'member' || normalizedRole === 'viewer'
      ? normalizedRole
      : 'member';
  const [isMembersExpanded, setIsMembersExpanded] = useState(false);
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [userIdInput, setUserIdInput] = useState('');
  const [selectedRole, setSelectedRole] = useState('member');
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);
  const [taskTitleInput, setTaskTitleInput] = useState('');
  const [taskDescriptionInput, setTaskDescriptionInput] = useState('');
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [removingMemberId, setRemovingMemberId] = useState(null);

  const fetchTasks = useCallback(async () => {
    if (!workspace?._id) return;
    try {
      setTasksLoading(true);
      const response = await getWorkspaceTasks(workspace._id);
      const data = response?.data ?? response;
      const taskList = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.tasks)
          ? data.tasks
          : Array.isArray(data)
            ? data
            : [];
      setTasks(taskList);
    } catch (error) {
      console.log('Failed to fetch tasks:', error?.message || error);
      setTasks([]);
      Alert.alert('Error', 'Failed to fetch tasks');
    } finally {
      setTasksLoading(false);
    }
  }, [workspace?._id]);

  useEffect(() => {
    const getCurrentUserId = async () => {
      try {
        const response = await getCurrentUser();
        const user = response?.data ?? response;
        setCurrentUserId(user?._id || user?.id);
      } catch (error) {
        console.log('Failed to get current user:', error?.message || error);
      }
    };
    getCurrentUserId();
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useFocusEffect(
    useCallback(() => {
      fetchTasks();
    }, [fetchTasks])
  );

  const fetchMembers = useCallback(async () => {
    if (!workspace?._id) return;
    try {
      setMembersLoading(true);
      const response = await getWorkspaceMembers(workspace._id);
      const data = response?.data ?? response;
      const membersList = Array.isArray(data?.items) ? data.items : Array.isArray(data?.members) ? data.members : Array.isArray(data) ? data : [];
      setMembers(membersList);
    } catch (error) {
      console.log('Failed to fetch members:', error?.message || error);
      Alert.alert('Error', 'Failed to fetch workspace members');
    } finally {
      setMembersLoading(false);
    }
  }, [workspace?._id]);

  const handleMembersToggle = async () => {
    if (isMembersExpanded) {
      setIsMembersExpanded(false);
    } else {
      setIsMembersExpanded(true);
      await fetchMembers();
    }
  };

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await fetchTasks();
      if (isMembersExpanded) {
        await fetchMembers();
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchMembers, fetchTasks, isMembersExpanded]);

  if (!workspace) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Workspace not found</Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const getRoleColor = () => {
    return role === 'owner' ? '#166534' : role === 'admin' ? '#92400e' : '#1e40af';
  };

  const getRoleBadgeColor = (memberRole) => {
    return memberRole === 'owner' ? '#dcfce7' : memberRole === 'admin' ? '#fef3c7' : '#dbeafe';
  };

  const getRoleTextColor = (memberRole) => {
    return memberRole === 'owner' ? '#166534' : memberRole === 'admin' ? '#92400e' : '#1e40af';
  };

  const handleDeleteWorkspace = () => {
    const isOwner = role === 'owner';
    
    Alert.alert(
      isOwner ? 'Delete Workspace' : 'Leave Workspace',
      isOwner 
        ? 'Are you sure you want to delete this workspace? This action cannot be undone.'
        : 'Are you sure you want to leave this workspace?',
      [
        { text: 'Cancel', onPress: () => setIsMenuOpen(false) },
        {
          text: isOwner ? 'Delete' : 'Leave',
          onPress: async () => {
            try {
              setIsDeleting(true);
              if (isOwner) {
                await deleteWorkspace(workspace._id);
              } else {
                if (!currentUserId) {
                  throw new Error('Unable to determine current user');
                }
                await leaveWorkspace(workspace._id, currentUserId);
              }
              Alert.alert('Success', isOwner ? 'Workspace deleted successfully' : 'You left the workspace');
              setIsMenuOpen(false);
              navigation.goBack();
            } catch (error) {
              Alert.alert('Error', error?.message || `Failed to ${isOwner ? 'delete' : 'leave'} workspace`);
            } finally {
              setIsDeleting(false);
            }
          },
          style: isOwner ? 'destructive' : 'default',
        },
      ]
    );
  };

  const handleAddMember = async () => {
    if (!userIdInput.trim()) {
      Alert.alert('Error', 'Please enter an email address');
      return;
    }
    if (role === 'admin' && selectedRole === 'admin') {
      Alert.alert('Error', 'Admins can only add members');
      return;
    }

    try {
      setIsAddingMember(true);
      await addMemberToWorkspace(workspace._id, {
        email: userIdInput.trim(),
        role: selectedRole,
      });
      Alert.alert('Success', 'Member added to workspace');
      setUserIdInput('');
      setSelectedRole('member');
      setIsAddMemberModalOpen(false);
      // Refresh members list
      await fetchMembers();
    } catch (error) {
      Alert.alert('Error', error?.message || 'Failed to add member');
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleCreateTask = async () => {
    if (role === 'viewer') {
      Alert.alert('Not allowed', 'Viewers cannot create tasks');
      return;
    }

    if (!taskTitleInput.trim()) {
      Alert.alert('Error', 'Please enter a task title');
      return;
    }

    if (!workspace?._id) {
      Alert.alert('Error', 'Workspace not found');
      return;
    }

    try {
      setIsCreatingTask(true);
      await createTask(workspace._id, {
        title: taskTitleInput,
        description: taskDescriptionInput,
      });
      Alert.alert('Success', 'Task created successfully');
      setTaskTitleInput('');
      setTaskDescriptionInput('');
      setIsCreateTaskModalOpen(false);
      await fetchTasks();
    } catch (error) {
      Alert.alert('Error', error?.message || 'Failed to create task');
    } finally {
      setIsCreatingTask(false);
    }
  };

  const getMemberUserId = (member) => {
    if (!member || typeof member !== 'object') return null;
    return member?.user?._id || member?.user?.id || member?.userId || member?.user_id || member?.id || null;
  };

  const canCurrentUserRemoveMember = (member) => {
    const currentRole = role;
    const targetUserId = getMemberUserId(member);
    const targetRole = String(member?.role || '').toLowerCase();

    if (!currentRole || !targetUserId) return false;
    if (targetUserId === currentUserId) return false;

    if (currentRole === 'member') return false;
    if (currentRole === 'admin') return targetRole === 'member';
    if (currentRole === 'owner') return targetRole !== 'owner';

    return false;
  };

  const handleRemoveMember = (member) => {
    const memberUserId = getMemberUserId(member);
    const isCurrentUser = memberUserId === currentUserId;
    
    Alert.alert(
      'Remove Member',
      isCurrentUser 
        ? 'Are you sure you want to remove yourself from this workspace?'
        : `Remove ${member?.user?.name || 'this member'} from the workspace?`,
      [
        { text: 'Cancel' },
        {
          text: 'Remove',
          onPress: async () => {
            try {
              if (!canCurrentUserRemoveMember(member)) {
                Alert.alert('Error', 'You do not have permission to remove this member');
                return;
              }
              if (!memberUserId) {
                Alert.alert('Error', 'Unable to remove member: invalid user id');
                return;
              }
              setRemovingMemberId(memberUserId);
              await removeMemberFromWorkspace(workspace._id, memberUserId);
              Alert.alert('Success', 'Member removed from workspace');
              await fetchMembers();
            } catch (error) {
              Alert.alert('Error', error?.message || 'Failed to remove member');
            } finally {
              setRemovingMemberId(null);
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#4f46e5"
            colors={['#4f46e5']}
          />
        }
      >
        {/* Header with Back Button */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>{'\u2190'} Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Workspace Details</Text>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setIsMenuOpen(true)}
          >
            <Text style={styles.menuButtonText}>{'\u22EE'}</Text>
          </TouchableOpacity>
        </View>

        {/* Workspace Name and Description - Normal Display */}
        <View style={styles.content}>
          <Text style={styles.workspaceName}>{workspace?.name || 'Untitled Workspace'}</Text>

          <View style={styles.roleContainer}>
            <Text style={[styles.roleText, { color: getRoleColor() }]}>
              Your Role: {role.charAt(0).toUpperCase() + role.slice(1)}
            </Text>
          </View>

          {workspace?.description && (
            <>
              <Text style={styles.sectionLabel}>Description</Text>
              <Text style={styles.descriptionText}>{workspace.description}</Text>
            </>
          )}

          {workspace?.createdAt && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Created:</Text>
              <Text style={styles.infoValue}>
                {new Date(workspace.createdAt).toLocaleDateString()}
              </Text>
            </View>
          )}

          <View style={styles.tasksSection}>
            <View style={styles.tasksHeader}>
              <Text style={styles.tasksTitle}>Tasks</Text>
              <TouchableOpacity
                style={[styles.inlineCreateTaskButton, role === 'viewer' && styles.disabledButton]}
                onPress={() => setIsCreateTaskModalOpen(true)}
                disabled={role === 'viewer'}
              >
                <Text style={styles.inlineCreateTaskButtonText}>+ Create Task</Text>
              </TouchableOpacity>
            </View>

            {tasksLoading ? (
              <ActivityIndicator size="small" color="#4f46e5" style={styles.loader} />
            ) : tasks.length === 0 ? (
              <View style={styles.emptyTasks}>
                <Text style={styles.emptyTasksText}>No tasks yet</Text>
              </View>
            ) : (
              <View style={styles.taskList}>
                {tasks.map((task, index) => (
                  <TaskCard
                    key={task?._id ?? task?.id ?? `task-${index}`}
                    task={task}
                    onPress={() =>
                      navigation.navigate('TaskDetail', {
                        taskId: task?._id ?? task?.id,
                        userRole: role,
                      })
                    }
                  />
                ))}
              </View>
            )}
          </View>

          {/* Collapsible Members Card */}
          <View style={styles.membersSection}>
            <TouchableOpacity
              style={styles.addMembersButton}
              onPress={() => setIsAddMemberModalOpen(true)}
            >
              <Text style={styles.addMembersButtonText}>+ Add Member</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.membersCard}
              onPress={handleMembersToggle}
              activeOpacity={0.7}
            >
              <View style={styles.membersHeader}>
                <Text style={styles.membersTitle}>Members</Text>
                <Text style={styles.expandIcon}>
                  {isMembersExpanded ? '\u25BC' : '\u25B6'}
                </Text>
              </View>
            </TouchableOpacity>

          {isMembersExpanded && (
            <View style={styles.membersContent}>
              {membersLoading ? (
                <ActivityIndicator size="small" color="#4f46e5" style={styles.loader} />
              ) : members.length === 0 ? (
                <View style={styles.emptyMembers}>
                  <Text style={styles.emptyMembersText}>No members found</Text>
                </View>
              ) : (
                members.map((member, index) => (
                  <View key={member?._id ?? getMemberUserId(member) ?? `member-${index}`} style={styles.memberItem}>
                    <View style={styles.memberIndicator} />
                    <View style={styles.memberInfo}>
                      <View style={styles.memberNameContainer}>
                        <Text style={styles.memberName}>
                          {member?.user?.name || 'Unknown'}
                        </Text>
                        <View style={[styles.roleBadge, { backgroundColor: getRoleBadgeColor(member?.role) }]}>
                          <Text style={[styles.roleBadgeText, { color: getRoleTextColor(member?.role) }]}>
                            {member?.role || 'member'}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {canCurrentUserRemoveMember(member) && (
                      <TouchableOpacity
                        style={styles.removeMemberButton}
                        onPress={() => handleRemoveMember(member)}
                        disabled={!getMemberUserId(member) || removingMemberId === getMemberUserId(member)}
                      >
                        <Text style={styles.removeMemberButtonText}>
                          {removingMemberId === getMemberUserId(member) ? '...' : '\u2715'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))
              )}
            </View>
          )}
          </View>
        </View>
      </ScrollView>

      {/* Add Member Modal */}
      <Modal
        visible={isAddMemberModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddMemberModalOpen(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.addMemberContent}>
            <View style={styles.addMemberHeader}>
              <TouchableOpacity
                onPress={() => setIsAddMemberModalOpen(false)}
              >
                <Text style={styles.closeButtonText}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.addMemberTitle}>Add Member</Text>
              <View style={styles.placeholder} />
            </View>

            <View style={styles.addMemberForm}>
              <View style={styles.formGroup}>
                <Text style={styles.labelText}>Email</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter email address"
                  value={userIdInput}
                  onChangeText={setUserIdInput}
                  editable={!isAddingMember}
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.labelText}>Role</Text>
                <View style={styles.roleSelector}>
                  {(role === 'owner' ? ['member', 'admin'] : ['member']).map((roleOption) => (
                    <TouchableOpacity
                      key={roleOption}
                      style={[
                        styles.roleOption,
                        selectedRole === roleOption && styles.roleOptionSelected,
                      ]}
                      onPress={() => setSelectedRole(roleOption)}
                      disabled={isAddingMember}
                    >
                      <Text
                        style={[
                          styles.roleOptionText,
                          selectedRole === roleOption && styles.roleOptionTextSelected,
                        ]}
                      >
                        {roleOption.charAt(0).toUpperCase() + roleOption.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <TouchableOpacity
                style={[styles.addButton, isAddingMember && styles.addButtonDisabled]}
                onPress={handleAddMember}
                disabled={isAddingMember}
              >
                {isAddingMember ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.addButtonText}>Add Member</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Create Task Modal */}
      <Modal
        visible={isCreateTaskModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCreateTaskModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.taskModalKeyboardContainer}
          >
            <View style={styles.taskModalCard}>
              <Text style={styles.taskModalTitle}>Create Task</Text>

              <TextInput
                style={styles.taskModalInput}
                placeholder="Task title"
                value={taskTitleInput}
                onChangeText={setTaskTitleInput}
                editable={!isCreatingTask}
                placeholderTextColor="#94a3b8"
              />

              <TextInput
                style={[styles.taskModalInput, styles.taskModalDescriptionInput]}
                placeholder="Task description (optional)"
                value={taskDescriptionInput}
                onChangeText={setTaskDescriptionInput}
                editable={!isCreatingTask}
                placeholderTextColor="#94a3b8"
                multiline
              />

              <View style={styles.taskModalActions}>
                <TouchableOpacity
                  style={styles.taskModalCancelButton}
                  onPress={() => setIsCreateTaskModalOpen(false)}
                  disabled={isCreatingTask}
                >
                  <Text style={styles.taskModalCancelButtonText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.taskModalCreateButton, isCreatingTask && styles.taskModalCreateButtonDisabled]}
                  onPress={handleCreateTask}
                  disabled={isCreatingTask}
                >
                  {isCreatingTask ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.taskModalCreateButtonText}>Create</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Menu Modal */}
      <Modal
        visible={isMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          onPress={() => setIsMenuOpen(false)}
          activeOpacity={1}
        >
          <View style={styles.menuContainer}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleDeleteWorkspace}
              disabled={isDeleting}
            >
              <Text style={[styles.deleteMenuText, role !== 'owner' && styles.leaveMenuText]}>
                {isDeleting 
                  ? role === 'owner' ? 'Deleting...' : 'Leaving...'
                  : role === 'owner' ? 'Delete Workspace' : 'Leave Workspace'
                }
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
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
  menuButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  menuButtonText: {
    color: '#4f46e5',
    fontSize: 20,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  content: {
    padding: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#ef4444',
    marginBottom: 16,
  },
  workspaceName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  roleContainer: {
    marginBottom: 20,
  },
  roleText: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    marginTop: 16,
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 16,
    color: '#334155',
    lineHeight: 22,
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    marginTop: 16,
  },
  infoLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
  },
  tasksSection: {
    marginTop: 24,
  },
  tasksHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },
  tasksTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  inlineCreateTaskButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  inlineCreateTaskButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  taskList: {
    gap: 8,
  },
  emptyTasks: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyTasksText: {
    fontSize: 14,
    color: '#64748b',
  },
  disabledButton: {
    opacity: 0.5,
  },
  membersCard: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginTop: 24,
  },
  membersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  membersTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  expandIcon: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  membersContent: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderTopWidth: 0,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    marginTop: -1,
    padding: 12,
  },
  memberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  memberIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#4f46e5',
    marginRight: 12,
  },
  memberInfo: {
    flex: 1,
  },
  memberNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  memberRole: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  removeMemberButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  removeMemberButtonText: {
    color: '#dc2626',
    fontSize: 16,
    fontWeight: '600',
  },
  loader: {
    paddingVertical: 20,
  },
  emptyMembers: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyMembersText: {
    fontSize: 14,
    color: '#94a3b8',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    paddingTop: 60,
  },
  menuContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    marginHorizontal: 16,
    marginTop: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  menuItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  deleteMenuText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ef4444',
  },
  leaveMenuText: {
    color: '#ef4444',
  },
  button: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 6,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  membersSection: {
    marginTop: 24,
  },
  addMembersButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#4f46e5',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  addMembersButtonText: {
    color: '#4f46e5',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  addMemberContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  addMemberHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 12,
  },
  closeButtonText: {
    color: '#4f46e5',
    fontSize: 16,
    fontWeight: '600',
  },
  addMemberTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  placeholder: {
    width: 60,
  },
  addMemberForm: {
    flex: 1,
  },
  formGroup: {
    marginBottom: 20,
  },
  labelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  roleSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  roleOption: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
  },
  roleOptionSelected: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  roleOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
  },
  roleOptionTextSelected: {
    color: '#ffffff',
  },
  addButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  addButtonDisabled: {
    opacity: 0.7,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  taskModalKeyboardContainer: {
    width: '100%',
  },
  taskModalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 20,
  },
  taskModalTitle: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 14,
  },
  taskModalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#0f172a',
    fontSize: 15,
    marginBottom: 10,
    backgroundColor: '#ffffff',
  },
  taskModalDescriptionInput: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  taskModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  taskModalCancelButton: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
  },
  taskModalCancelButtonText: {
    color: '#334155',
    fontWeight: '700',
    fontSize: 14,
  },
  taskModalCreateButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskModalCreateButtonDisabled: {
    opacity: 0.7,
  },
  taskModalCreateButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
});

export default WorkspaceDetailScreen;


