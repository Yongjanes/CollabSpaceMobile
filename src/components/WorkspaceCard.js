import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const WorkspaceCard = ({ workspace, index, role, onWorkspaceDeleted, navigation }) => {
  const normalizedRole = String(role || '').toLowerCase();
  const effectiveRole =
    normalizedRole === 'owner' || normalizedRole === 'admin' || normalizedRole === 'member'
      ? normalizedRole
      : 'member';

  const getRoleBadgeColor = () => {
    return effectiveRole === 'owner' ? '#dcfce7' : effectiveRole === 'admin' ? '#fef3c7' : '#dbeafe';
  };

  const getRoleTextColor = () => {
    return effectiveRole === 'owner' ? '#166534' : effectiveRole === 'admin' ? '#92400e' : '#1e40af';
  };

  const handleCardPress = () => {
    navigation?.navigate('WorkspaceDetail', { workspace, role: effectiveRole });
  };

  return (
    <TouchableOpacity onPress={handleCardPress} activeOpacity={0.7}>
      <View style={styles.card}>
        <View style={styles.cardContent}>
          <View style={styles.textContainer}>
            <View style={styles.titleContainer}>
              <Text style={styles.cardTitle}>
                {workspace?.name || `Workspace ${index + 1}`}
              </Text>
              <View style={[styles.roleBadge, { backgroundColor: getRoleBadgeColor() }]}>
                <Text style={[styles.roleBadgeText, { color: getRoleTextColor() }]}>
                  {effectiveRole.charAt(0).toUpperCase() + effectiveRole.slice(1)}
                </Text>
              </View>
            </View>
            <Text style={styles.cardMeta}>
              {workspace?.description || 'No description'}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
  },
  cardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  textContainer: {
    flex: 1,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  cardMeta: {
    fontSize: 13,
    color: '#475569',
  },
});

export default WorkspaceCard;
