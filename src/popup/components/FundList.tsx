import React, { useState } from 'react';
import { FundData, FundGroup } from '../../types/fund';
import { formatNumber, formatCurrency, formatPercent, getGrowthColor, formatTime } from '../../utils/formatter';

interface FundListProps {
  funds: FundData[];
  groups: FundGroup[];
  onRemove: (code: string) => void;
  onGroupChange: (code: string, groupId: string | undefined) => void;
}

const FundList: React.FC<FundListProps> = ({ funds, groups, onRemove, onGroupChange }) => {
  const [editingGroup, setEditingGroup] = useState<string | null>(null);

  const getGroupName = (groupId?: string): string => {
    if (!groupId) return '未分类';
    const group = groups.find(g => g.id === groupId);
    return group?.name || '未分类';
  };

  // 获取涨跌样式类
  const getGrowthClass = (value: number): string => {
    if (value > 0) return 'growth-positive';
    if (value < 0) return 'growth-negative';
    return 'growth-neutral';
  };

  return (
    <div className="fund-list">
      {funds.map(fund => (
        <div key={fund.code} className="fund-item">
          <div className="fund-header">
            <div className="fund-info">
              {/* 分组标签 */}
              {fund.groupId && (
                <span className="fund-group-badge" onClick={() => setEditingGroup(editingGroup === fund.code ? null : fund.code)}>
                  📁 {getGroupName(fund.groupId)}
                </span>
              )}
              {!fund.groupId && (
                <span className="fund-group-badge" onClick={() => setEditingGroup(editingGroup === fund.code ? null : fund.code)}>
                  📁 点击选择分组
                </span>
              )}
              
              {/* 分组选择下拉 */}
              {editingGroup === fund.code && (
                <div style={{ marginTop: '4px', marginBottom: '8px' }}>
                  <select
                    value={fund.groupId || ''}
                    onChange={e => {
                      onGroupChange(fund.code, e.target.value || undefined);
                      setEditingGroup(null);
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-color)',
                      fontSize: '12px',
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    <option value="">未分类</option>
                    {groups.map(group => (
                      <option key={group.id} value={group.id}>{group.name}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => setEditingGroup(null)}
                    style={{
                      marginLeft: '8px',
                      padding: '4px 8px',
                      fontSize: '12px',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-muted)'
                    }}
                  >
                    取消
                  </button>
                </div>
              )}

              <h3 className="fund-name">{fund.name}</h3>
              <span className="fund-code">{fund.code}</span>
            </div>
            <button 
              className="remove-btn"
              onClick={() => onRemove(fund.code)}
              title="删除"
            >
              ✕
            </button>
          </div>

          <div className="fund-content">
            {fund.estimatedValue === 0 && (
              <div className="data-warning">
                <strong>⚠️ 无法从数据源获取数据</strong>
                <br />解决方案：
                <br />• 基于持仓计算（推荐）
                <br />• 手动输入当前净值
              </div>
            )}
            <div className="row">
              <span className="label">实时估值</span>
              <span className="value">{formatCurrency(fund.estimatedValue)}</span>
            </div>
            <div className="row">
              <span className="label">持有份额</span>
              <span className="value">{formatNumber(fund.shares)}</span>
            </div>
            <div className="row">
              <span className="label">当前价值</span>
              <span className="value">{formatCurrency(fund.totalValue)}</span>
            </div>
          </div>

          <div className="fund-footer">
            <div 
              className={`growth ${getGrowthClass(fund.dailyGrowth)}`}
              style={{ color: getGrowthColor(fund.dailyGrowth) }}
            >
              <span>日涨跌</span>
              <span className="value">{formatPercent(fund.dailyGrowth)}</span>
            </div>
            {fund.profitLossRate !== 0 && (
              <div 
                className={`growth ${getGrowthClass(fund.profitLossRate)}`}
                style={{ color: getGrowthColor(fund.profitLossRate) }}
              >
                <span>收益率</span>
                <span className="value">{formatPercent(fund.profitLossRate)}</span>
              </div>
            )}
            <div className="update-time">
              {formatTime(fund.lastUpdate)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default FundList;
