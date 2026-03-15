import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const statusColorMap = {
  todo: { background: '#e0f2fe', text: '#075985' },
  'in-progress': { background: '#fef3c7', text: '#92400e' },
  done: { background: '#dcfce7', text: '#166534' },
};

const TaskCard = ({ task, onPress }) => {
  const title = task?.title || task?.name || 'Untitled Task';
  const description = task?.description || 'No description';
  const rawStatus = String(task?.status || 'todo').toLowerCase();
  const status = rawStatus === 'in-progress' || rawStatus === 'done' ? rawStatus : 'todo';
  const statusStyle = statusColorMap[status];

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: statusStyle.background }]}>
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {status}
            </Text>
          </View>
        </View>

        <Text style={styles.description} numberOfLines={3}>
          {description}
        </Text>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  description: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
});

export default TaskCard;
