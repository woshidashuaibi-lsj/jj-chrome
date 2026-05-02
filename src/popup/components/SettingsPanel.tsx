import React, { useState, useEffect } from 'react';
import { Theme, GroupType } from '../../types/fund';
import { getSettings, saveSettings, getGroups, addGroup, removeGroup, MIN_REFRESH_INTERVAL, MAX_REFRESH_INTERVAL, exportData, importData } from '../../utils/storage';

interface SettingsPanelProps {
  onClose: () => void;
  onDataChanged: () => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ onClose, onDataChanged }) => {
  const [settings, setSettings] = useState({
    refreshInterval: 60000,
    autoRefresh: true,
    theme: 'light' as Theme
  });
  const [groups, setGroups] = useState<Array<{ id: string; name: string; type: GroupType }>>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupType, setNewGroupType] = useState<GroupType>('mixed');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [loading, setLoading] = useState(false);

  // 刷新间隔选项（秒）
  const refreshOptions = [
    { value: 10, label: '10秒' },
    { value: 30, label: '30秒' },
    { value: 60, label: '1分钟' },
    { value: 120, label: '2分钟' },
    { value: 300, label: '5分钟' }
  ];

  const groupTypeOptions: { value: GroupType; label: string }[] = [
    { value: 'mixed', label: '混合型' },
    { value: 'stock', label: '股票型' },
    { value: 'qdii', label: 'QDII' },
    { value: 'bond', label: '债券型' }
  ];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [savedSettings, savedGroups] = await Promise.all([
        getSettings(),
        getGroups()
      ]);
      setSettings(savedSettings);
      setGroups(savedGroups);
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const showMessage = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSaveSettings = async () => {
    try {
      await saveSettings(settings);
      showMessage('设置已保存', 'success');
      onDataChanged();
    } catch (error) {
      showMessage('保存失败', 'error');
    }
  };

  const handleAddGroup = async () => {
    if (!newGroupName.trim()) {
      showMessage('请输入分组名称', 'error');
      return;
    }

    try {
      await addGroup({
        name: newGroupName.trim(),
        type: newGroupType
      });
      setNewGroupName('');
      await loadData();
      showMessage('分组已添加', 'success');
      onDataChanged();
    } catch (error) {
      showMessage('添加失败', 'error');
    }
  };

  const handleRemoveGroup = async (groupId: string, groupName: string) => {
    if (!window.confirm(`确定要删除分组「${groupName}」吗？该分组下的基金将被移至未分类。`)) {
      return;
    }

    try {
      await removeGroup(groupId);
      await loadData();
      showMessage('分组已删除', 'success');
      onDataChanged();
    } catch (error) {
      showMessage('删除失败', 'error');
    }
  };

  const handleExport = async () => {
    try {
      setLoading(true);
      const data = await exportData();

      // 创建下载
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fund-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showMessage('导出成功', 'success');
    } catch (error) {
      showMessage('导出失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        setLoading(true);
        const text = await file.text();
        const result = await importData(text);

        if (result.success) {
          showMessage(`成功导入 ${result.importedCount} 条基金数据`, 'success');
          await loadData();
          onDataChanged();
        } else {
          showMessage(result.error || '导入失败', 'error');
        }
      } catch (error) {
        showMessage('导入失败', 'error');
      } finally {
        setLoading(false);
      }
    };

    input.click();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal settings-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>设置</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-content">
          {message && (
            <div className={`message-box ${message.type}`}>
              {message.text}
            </div>
          )}

          {/* 主题设置 */}
          <div className="settings-section">
            <h3 className="section-title">主题</h3>
            <div className="theme-options">
              <button
                className={`theme-btn ${settings.theme === 'light' ? 'active' : ''}`}
                onClick={() => setSettings({ ...settings, theme: 'light' })}
              >
                ☀️ 浅色
              </button>
              <button
                className={`theme-btn ${settings.theme === 'dark' ? 'active' : ''}`}
                onClick={() => setSettings({ ...settings, theme: 'dark' })}
              >
                🌙 深色
              </button>
            </div>
          </div>

          {/* 刷新设置 */}
          <div className="settings-section">
            <h3 className="section-title">刷新设置</h3>
            <div className="setting-item">
              <label>
                <input
                  type="checkbox"
                  checked={settings.autoRefresh}
                  onChange={e => setSettings({ ...settings, autoRefresh: e.target.checked })}
                />
                <span style={{ marginLeft: '8px' }}>自动刷新</span>
              </label>
            </div>
            {settings.autoRefresh && (
              <div className="setting-item">
                <label>刷新间隔</label>
                <select
                  value={settings.refreshInterval / 1000}
                  onChange={e => setSettings({ ...settings, refreshInterval: parseInt(e.target.value) * 1000 })}
                  className="setting-select"
                >
                  {refreshOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="hint">刷新间隔范围: 10秒 ~ 5分钟</div>
          </div>

          {/* 分组管理 */}
          <div className="settings-section">
            <h3 className="section-title">分组管理</h3>
            <div className="group-list">
              {groups.map(group => (
                <div key={group.id} className="group-item">
                  <span className="group-name">
                    {group.name}
                    <span className="group-type">({groupTypeOptions.find(g => g.value === group.type)?.label})</span>
                  </span>
                  <button
                    className="btn-remove-group"
                    onClick={() => handleRemoveGroup(group.id, group.name)}
                  >
                    删除
                  </button>
                </div>
              ))}
            </div>
            <div className="add-group-form">
              <input
                type="text"
                placeholder="分组名称"
                value={newGroupName}
                onChange={e => setNewGroupName(e.target.value)}
                className="group-input"
              />
              <select
                value={newGroupType}
                onChange={e => setNewGroupType(e.target.value as GroupType)}
                className="group-select"
              >
                {groupTypeOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <button className="btn-add-group" onClick={handleAddGroup}>
                添加
              </button>
            </div>
          </div>

          {/* 数据管理 */}
          <div className="settings-section">
            <h3 className="section-title">数据管理</h3>
            <div className="data-actions">
              <button
                className="btn-export"
                onClick={handleExport}
                disabled={loading}
              >
                📤 导出数据
              </button>
              <button
                className="btn-import"
                onClick={handleImport}
                disabled={loading}
              >
                📥 导入数据
              </button>
            </div>
            <div className="hint">导出的数据保存在本地文件中，不会上传到任何服务器</div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSaveSettings}
            disabled={loading}
          >
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;
