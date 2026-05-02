import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { FundData, FundGroup, Theme } from '../types/fund';
import FundList from './components/FundList';
import AddFundModal from './components/AddFundModal';
import StatsPanel from './components/StatsPanel';
import SettingsPanel from './components/SettingsPanel';
import { getSettings, getGroups, updateFundGroup } from '../utils/storage';
import '../styles/popup.css';

const Popup: React.FC = () => {
  const [funds, setFunds] = useState<FundData[]>([]);
  const [groups, setGroups] = useState<FundGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>(undefined);
  const [theme, setTheme] = useState<Theme>('light');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(60000);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 应用主题
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // 初始加载
  useEffect(() => {
    loadData();
  }, []);

  // 设置自动刷新定时器
  useEffect(() => {
    // 清除旧的定时器
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    // 如果启用了自动刷新且有基金，设置新的定时器
    if (autoRefresh && funds.length > 0) {
      console.log(`Setting auto-refresh interval: ${refreshInterval / 1000} seconds`);
      refreshTimerRef.current = setInterval(refreshFunds, refreshInterval);
    }

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, [autoRefresh, refreshInterval, funds.length]);

  const loadData = async () => {
    try {
      const [result, savedGroups, savedSettings] = await Promise.all([
        chrome.storage.local.get('fundTrackerData'),
        getGroups(),
        getSettings()
      ]);

      const fundList = result.fundTrackerData?.funds || [];
      setFunds(fundList);
      setGroups(savedGroups);
      setTheme(savedSettings.theme || 'light');
      setRefreshInterval(savedSettings.refreshInterval || 60000);
      setAutoRefresh(savedSettings.autoRefresh !== false);

      // 如果有基金，立即刷新一次
      if (fundList.length > 0) {
        await refreshFunds();
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshFunds = async () => {
    try {
      chrome.runtime.sendMessage(
        { action: 'refreshAllFunds' },
        async (response) => {
          if (response?.success) {
            setFunds(response.data);
          }
        }
      );
    } catch (error) {
      console.error('Error refreshing funds:', error);
    }
  };

  const handleAddFund = async (fundInfo: any) => {
    try {
      const result = await chrome.storage.local.get('fundTrackerData');
      if (result.fundTrackerData) {
        const initialNetValue = fundInfo.currentNetValue || 0;
        const initialTotalValue = initialNetValue * fundInfo.shares;
        
        result.fundTrackerData.funds.push({
          ...fundInfo,
          addedAt: Date.now(),
          netValue: initialNetValue,
          estimatedValue: initialNetValue,
          dailyGrowth: 0,
          totalValue: initialTotalValue,
          profitLoss: fundInfo.costPrice ? (initialNetValue - fundInfo.costPrice) * fundInfo.shares : 0,
          profitLossRate: fundInfo.costPrice ? ((initialNetValue - fundInfo.costPrice) / fundInfo.costPrice) * 100 : 0,
          lastUpdate: initialNetValue > 0 ? Date.now() : 0
        });
        await chrome.storage.local.set({ fundTrackerData: result.fundTrackerData });
        
        // 刷新数据
        const newFunds = result.fundTrackerData.funds;
        setFunds(newFunds);
        setShowAddModal(false);
        
        // 立即刷新新添加的基金
        await refreshFunds();
      }
    } catch (error) {
      console.error('Error adding fund:', error);
    }
  };

  const handleRemoveFund = async (code: string) => {
    try {
      const result = await chrome.storage.local.get('fundTrackerData');
      if (result.fundTrackerData) {
        result.fundTrackerData.funds = result.fundTrackerData.funds.filter(
          (f: FundData) => f.code !== code
        );
        await chrome.storage.local.set({ fundTrackerData: result.fundTrackerData });
        
        const newFunds = result.fundTrackerData.funds;
        setFunds(newFunds);
      }
    } catch (error) {
      console.error('Error removing fund:', error);
    }
  };

  const handleManualRefresh = async () => {
    setLoading(true);
    await refreshFunds();
    setTimeout(() => setLoading(false), 500);
  };

  const handleDataChanged = async () => {
    // 重新加载数据
    const [result, savedGroups, savedSettings] = await Promise.all([
      chrome.storage.local.get('fundTrackerData'),
      getGroups(),
      getSettings()
    ]);

    const fundList = result.fundTrackerData?.funds || [];
    setFunds(fundList);
    setGroups(savedGroups);
    setTheme(savedSettings.theme || 'light');
    setRefreshInterval(savedSettings.refreshInterval || 60000);
    setAutoRefresh(savedSettings.autoRefresh !== false);
  };

  const handleGroupChange = async (fundCode: string, groupId: string | undefined) => {
    await updateFundGroup(fundCode, groupId);
    // 刷新本地状态
    setFunds(prev => prev.map(f => 
      f.code === fundCode ? { ...f, groupId } : f
    ));
  };

  // 筛选基金
  const filteredFunds = selectedGroupId 
    ? funds.filter(f => f.groupId === selectedGroupId)
    : funds;

  // 计算各分组的基金数量
  const getGroupCount = (groupId: string | undefined) => {
    if (groupId === undefined) {
      return funds.filter(f => !f.groupId).length;
    }
    return funds.filter(f => f.groupId === groupId).length;
  };

  return (
    <div className="popup">
      {/* 头部 */}
      <div className="popup-header">
        <div className="total-assets">
          <span className="label">总资产</span>
          <span className="amount">
            ¥ {funds.reduce((sum, fund) => sum + fund.totalValue, 0).toFixed(2)}
          </span>
        </div>
        <div className="header-actions">
          <button 
            className="refresh-btn" 
            onClick={handleManualRefresh}
            disabled={loading}
            title="刷新"
          >
            🔄
          </button>
          <button 
            className="settings-btn" 
            onClick={() => setShowSettings(true)}
            title="设置"
          >
            ⚙️
          </button>
        </div>
      </div>

      {/* 收益统计面板 */}
      {funds.length > 0 && (
        <StatsPanel funds={funds} />
      )}

      {/* 分组标签 */}
      {funds.length > 0 && (
        <div className="group-tabs">
          <button
            className={`group-tab ${selectedGroupId === undefined ? 'active' : ''}`}
            onClick={() => setSelectedGroupId(undefined)}
          >
            全部
            <span className="count">({funds.length})</span>
          </button>
          {groups.map(group => (
            <button
              key={group.id}
              className={`group-tab ${selectedGroupId === group.id ? 'active' : ''}`}
              onClick={() => setSelectedGroupId(group.id)}
            >
              {group.name}
              <span className="count">({getGroupCount(group.id)})</span>
            </button>
          ))}
        </div>
      )}

      {/* 基金列表 */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
          </div>
        ) : funds.length === 0 ? (
          <div className="empty-state">
            <p>还没有添加基金</p>
            <p className="hint">点击下方按钮添加你购买的基金</p>
          </div>
        ) : filteredFunds.length === 0 ? (
          <div className="empty-state">
            <p>该分组没有基金</p>
            <p className="hint">选择其他分组查看</p>
          </div>
        ) : (
          <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
            <FundList 
              funds={filteredFunds} 
              groups={groups}
              onRemove={handleRemoveFund}
              onGroupChange={handleGroupChange}
            />
          </div>
        )}
      </div>

      {/* 添加基金按钮 */}
      <button 
        className="add-fund-btn"
        onClick={() => setShowAddModal(true)}
      >
        + 添加基金
      </button>

      {/* 添加基金模态框 */}
      {showAddModal && (
        <AddFundModal 
          groups={groups}
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddFund}
        />
      )}

      {/* 设置面板 */}
      {showSettings && (
        <SettingsPanel 
          onClose={() => setShowSettings(false)}
          onDataChanged={handleDataChanged}
        />
      )}
    </div>
  );
};

export default Popup;

// 挂载React应用
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<Popup />);
