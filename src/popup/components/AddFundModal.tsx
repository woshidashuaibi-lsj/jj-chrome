import React, { useState } from 'react';
import { FundHolding, FundGroup } from '../../types/fund';
import HoldingsEditor from './HoldingsEditor';

interface AddFundModalProps {
  groups?: FundGroup[];
  onClose: () => void;
  onAdd: (fundInfo: { 
    code: string; 
    name: string; 
    shares: number; 
    costPrice?: number; 
    currentNetValue?: number;
    holdings?: FundHolding[];
    useHoldingsForEstimate?: boolean;
    groupId?: string;
  }) => void;
}

const AddFundModal: React.FC<AddFundModalProps> = ({ groups = [], onClose, onAdd }) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [shares, setShares] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [currentNetValue, setCurrentNetValue] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showManualValue, setShowManualValue] = useState(false);
  const [showHoldings, setShowHoldings] = useState(false);
  const [holdings, setHoldings] = useState<FundHolding[]>([]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // 验证
    if (!code || !/^\d{6}$/.test(code)) {
      setError('基金代码必须是6位数字');
      return;
    }
    if (!name.trim()) {
      setError('请输入基金名称');
      return;
    }
    if (!shares || isNaN(parseFloat(shares)) || parseFloat(shares) <= 0) {
      setError('请输入正确的持有份额');
      return;
    }

    setLoading(true);
    try {
      onAdd({
        code,
        name,
        shares: parseFloat(shares),
        costPrice: costPrice ? parseFloat(costPrice) : undefined,
        currentNetValue: showManualValue && currentNetValue ? parseFloat(currentNetValue) : undefined,
        holdings: showHoldings && holdings.length > 0 ? holdings : undefined,
        useHoldingsForEstimate: showHoldings && holdings.length > 0,
        groupId: selectedGroupId || undefined
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>添加基金</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label htmlFor="code">基金代码 *</label>
            <input
              id="code"
              type="text"
              placeholder="如: 110022"
              value={code}
              onChange={e => setCode(e.target.value)}
              disabled={loading}
              maxLength={6}
            />
            <span className="hint">6位数字代码</span>
          </div>

          <div className="form-group">
            <label htmlFor="name">基金名称 *</label>
            <input
              id="name"
              type="text"
              placeholder="如: 易方达消费行业"
              value={name}
              onChange={e => setName(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="shares">持有份额 *</label>
            <input
              id="shares"
              type="number"
              placeholder="如: 1000.5"
              value={shares}
              onChange={e => setShares(e.target.value)}
              disabled={loading}
              step="0.01"
            />
          </div>

          <div className="form-group">
            <label htmlFor="costPrice">成本价（可选）</label>
            <input
              id="costPrice"
              type="number"
              placeholder="用于计算收益率"
              value={costPrice}
              onChange={e => setCostPrice(e.target.value)}
              disabled={loading}
              step="0.0001"
            />
            <span className="hint">用于计算收益率，可不填</span>
          </div>

          {/* 分组选择 */}
          {groups.length > 0 && (
            <div className="form-group">
              <label htmlFor="groupId">选择分组（可选）</label>
              <select
                id="groupId"
                value={selectedGroupId}
                onChange={e => setSelectedGroupId(e.target.value)}
                disabled={loading}
              >
                <option value="">未分类</option>
                {groups.map(group => (
                  <option key={group.id} value={group.id}>{group.name}</option>
                ))}
              </select>
              <span className="hint">将基金归类到对应分组</span>
            </div>
          )}

          <div className="form-group">
            <label>
              <input
                type="checkbox"
                checked={showManualValue}
                onChange={e => setShowManualValue(e.target.checked)}
                disabled={loading}
              />
              <span style={{ marginLeft: '8px' }}>手动输入当前净值</span>
            </label>
            <span className="hint">如果API无法获取数据，可手动输入。从天天基金、东方财富或基金公司App查看实时净值</span>
          </div>

          {showManualValue && (
             <div className="form-group">
               <label htmlFor="currentNetValue">当前净值 *</label>
               <input
                 id="currentNetValue"
                 type="number"
                 placeholder="如: 1.5432"
                 value={currentNetValue}
                 onChange={e => setCurrentNetValue(e.target.value)}
                 disabled={loading}
                 step="0.0001"
               />
               <span className="hint">从天天基金或易方达App查看</span>
             </div>
           )}

          <div className="form-group">
            <label>
              <input
                type="checkbox"
                checked={showHoldings}
                onChange={e => setShowHoldings(e.target.checked)}
                disabled={loading}
              />
              <span style={{ marginLeft: '8px' }}>基于持仓计算估值</span>
            </label>
            <span className="hint">添加基金持仓的股票，自动计算基金实时估值</span>
          </div>

          {showHoldings && (
            <div className="form-group" style={{ border: '1px solid var(--border-color)', padding: '12px', borderRadius: '4px' }}>
              <HoldingsEditor holdings={holdings} onChange={setHoldings} />
            </div>
          )}

          {error && <div className="error-message">{error}</div>}

          <div className="modal-footer">
            <button 
              type="button" 
              className="btn btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              取消
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? '添加中...' : '添加'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddFundModal;
