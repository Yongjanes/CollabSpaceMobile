import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { createWorkspace, getUserAssignedTasks, getUserDashboard, logoutUser } from '../services/authApi';
import WorkspaceCard from '../components/WorkspaceCard';

const DashboardScreen = ({ navigation }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isTasksOpen, setIsTasksOpen] = useState(true);
  const [isWorkspacesOpen, setIsWorkspacesOpen] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceDescription, setWorkspaceDescription] = useState('');
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [recentTasks, setRecentTasks] = useState([]);
  const [username, setUsername] = useState('User');
  const [errorText, setErrorText] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const getRelativeTime = (dateValue) => {
    if (!dateValue) return 'Unknown time';
    const timestamp = new Date(dateValue).getTime();
    if (Number.isNaN(timestamp)) return 'Unknown time';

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

  const loadDashboard = useCallback(async () => {
    try {
      const [dashboardResponse, userTasksResponse] = await Promise.all([
        getUserDashboard(),
        getUserAssignedTasks({ page: 1, limit: 10 }),
      ]);
      const data = dashboardResponse?.data ?? dashboardResponse;
      const userTasksData = userTasksResponse?.data ?? userTasksResponse;
      const user = data?.user ?? data?.profile ?? null;
      const assignedItems = Array.isArray(userTasksData?.items)
        ? userTasksData.items
        : Array.isArray(userTasksData?.tasks)
          ? userTasksData.tasks
          : Array.isArray(userTasksData)
            ? userTasksData
            : [];

      setDashboardData(data);
      setRecentTasks(assignedItems);
      setUsername(user?.name || 'User');
      setErrorText('');
    } catch (error) {
      const message = error?.message || 'Failed to fetch dashboard data';
      setErrorText(message);
      console.log('Failed to fetch dashboard:', message);

      if (error?.status === 401 || String(message).toLowerCase().includes('invalid authentication')) {
        await logoutUser();
        navigation.replace('Login');
      }
    } finally {
      setIsLoading(false);
    }
  }, [navigation]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadDashboard();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadDashboard]);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logoutUser();
      navigation.replace('Login');
    } catch (error) {
      console.log('Logout failed:', error?.message || error);
    } finally {
      setIsLoggingOut(false);
      setIsSidebarOpen(false);
    }
  };

  const handleCreateWorkspace = async () => {
    if (!workspaceName.trim()) {
      Alert.alert('Missing name', 'Workspace name is required.');
      return;
    }

    try {
      setIsCreatingWorkspace(true);
      await createWorkspace({
        name: workspaceName.trim(),
        description: workspaceDescription.trim() || undefined,
      });
      setWorkspaceName('');
      setWorkspaceDescription('');
      setIsCreateModalOpen(false);
      await loadDashboard();
    } catch (error) {
      Alert.alert('Create workspace failed', error?.message || 'Please try again.');
    } finally {
      setIsCreatingWorkspace(false);
    }
  };

  const resolveWorkspaceRole = (item) => {
    const candidate =
      item?.role ??
      item?.userRole ??
      item?.workspaceRole ??
      item?.memberRole ??
      item?.workspaceMemberRole ??
      item?.membership?.role ??
      item?.workspaceMembership?.role ??
      item?.workspace?.role ??
      item?.workspace?.userRole ??
      item?.workspace?.workspaceRole ??
      item?.workspace?.memberRole ??
      item?.workspace?.workspaceMemberRole ??
      item?.workspace?.membership?.role ??
      item?.workspace?.workspaceMembership?.role;

    const normalized = String(candidate || '').toLowerCase();
    if (normalized === 'owner' || normalized === 'admin' || normalized === 'member') {
      return normalized;
    }
    return 'member';
  };

  const workspaces = Array.isArray(dashboardData?.workspaces)
    ? dashboardData.workspaces.map(item => ({
        workspace: item.workspace || item,
        role: resolveWorkspaceRole(item),
      }))
    : Array.isArray(dashboardData?.userWorkspaces)
      ? dashboardData.userWorkspaces.map(item => ({
          workspace: item.workspace || item,
          role: resolveWorkspaceRole(item),
        }))
      : [];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Hello, {username}</Text>
        <TouchableOpacity onPress={() => setIsSidebarOpen(true)} style={styles.menuButton}>
          <Text style={styles.menuText}>Menu</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {isLoading ? (
          <ActivityIndicator size="large" color="#4f46e5" />
        ) : (
          <ScrollView
            style={styles.dataScroll}
            contentContainerStyle={styles.dataContainer}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                tintColor="#4f46e5"
                colors={['#4f46e5']}
              />
            }
          >
            {errorText ? (
              <Text style={styles.errorText}>{errorText}</Text>
            ) : (
              <>
            <TouchableOpacity style={styles.sectionHeader} onPress={() => setIsTasksOpen(prev => !prev)}>
              <Text style={styles.sectionTitle}>Recent Tasks</Text>
              <Text style={styles.sectionToggle}>{isTasksOpen ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
            {isTasksOpen ? (
              <View style={styles.sectionBody}>
                {recentTasks.length === 0 ? (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>You're all caught up.</Text>
                  </View>
                ) : (
                  recentTasks.map((task, index) => (
                    <TouchableOpacity
                      key={task?._id ?? task?.id ?? `task-${index}`}
                      activeOpacity={0.75}
                      onPress={() =>
                        navigation.navigate('TaskDetail', {
                          taskId: task?._id ?? task?.id,
                        })
                      }
                    >
                      <View style={styles.card}>
                        <Text style={styles.cardTitle}>
                          {task?.title || `Task ${index + 1}`}
                        </Text>
                        <Text style={styles.cardMeta}>
                          {task?.status || 'todo'}  {`\u2022`}  {task?.workspaceId?.name || 'Unknown workspace'}  {`\u2022`}  {getRelativeTime(task?.createdAt)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            ) : null}

            <TouchableOpacity style={styles.sectionHeader} onPress={() => setIsWorkspacesOpen(prev => !prev)}>
              <Text style={styles.sectionTitle}>Workspaces</Text>
              <Text style={styles.sectionToggle}>{isWorkspacesOpen ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
            {isWorkspacesOpen ? (
              <View style={styles.sectionBody}>
                {workspaces.length === 0 ? (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>
                      No workspaces yet.
                    </Text>
                  </View>
                ) : (
                      workspaces.map((item, index) => (
                        <WorkspaceCard
                          key={item?.workspace?._id ?? `workspace-${index}`}
                          workspace={item?.workspace}
                          index={index}
                          role={item?.role}
                          onWorkspaceDeleted={loadDashboard}
                          navigation={navigation}
                        />
                      ))
                    )}
              </View>
            ) : null}
              </>
            )}
          </ScrollView>
        )}
      </View>

      {isSidebarOpen ? (
        <>
          <TouchableOpacity style={styles.backdrop} onPress={() => setIsSidebarOpen(false)} />
          <View style={styles.sidebar}>
            <Text style={styles.sidebarTitle}>Options</Text>
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} disabled={isLoggingOut}>
              <Text style={styles.logoutText}>{isLoggingOut ? 'Logging out...' : 'Logout'}</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : null}

      <TouchableOpacity style={styles.fabButton} onPress={() => setIsCreateModalOpen(true)}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      <Modal
        visible={isCreateModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalKeyboardContainer}
          >
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Create Workspace</Text>
              <TextInput
                style={styles.modalInput}
                value={workspaceName}
                onChangeText={setWorkspaceName}
                placeholder="Workspace name"
                placeholderTextColor="#94a3b8"
              />
              <TextInput
                style={[styles.modalInput, styles.modalDescriptionInput]}
                value={workspaceDescription}
                onChangeText={setWorkspaceDescription}
                placeholder="Description (optional)"
                placeholderTextColor="#94a3b8"
                multiline
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setIsCreateModalOpen(false)}
                  disabled={isCreatingWorkspace}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.createButton}
                  onPress={handleCreateWorkspace}
                  disabled={isCreatingWorkspace}
                >
                  <Text style={styles.createButtonText}>{isCreatingWorkspace ? 'Creating...' : 'Create'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuButton: {
    paddingVertical: 8,
    paddingLeft: 12,
  },
  menuText: {
    color: '#4f46e5',
    fontSize: 16,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  dataScroll: {
    width: '100%',
  },
  dataContainer: {
    paddingBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  sectionToggle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4f46e5',
  },
  sectionBody: {
    marginBottom: 10,
    gap: 8,
  },
  card: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  cardMeta: {
    fontSize: 13,
    color: '#475569',
  },
  emptyText: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500',
    lineHeight: 20,
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  errorText: {
    fontSize: 14,
    color: '#dc2626',
    fontWeight: '600',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  sidebar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 240,
    backgroundColor: '#ffffff',
    paddingTop: 60,
    paddingHorizontal: 16,
    borderLeftWidth: 1,
    borderLeftColor: '#e5e7eb',
  },
  sidebarTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 18,
  },
  logoutButton: {
    backgroundColor: '#ef4444',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  logoutText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  fabButton: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  fabText: {
    color: '#ffffff',
    fontSize: 30,
    lineHeight: 32,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalKeyboardContainer: {
    width: '100%',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
  },
  modalTitle: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 14,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#0f172a',
    fontSize: 15,
    marginBottom: 10,
  },
  modalDescriptionInput: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cancelButtonText: {
    color: '#334155',
    fontWeight: '700',
    fontSize: 14,
  },
  createButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  createButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
});

export default DashboardScreen;
