import { Fund, FundData, StorageData, FundGroup, GroupType, ExportData } from '../types/fund';

const STORAGE_KEY = 'fundTrackerData';
const EXPORT_VERSION = '1.0.0';

// 刷新间隔范围（毫秒）
export const MIN_REFRESH_INTERVAL = 10000; // 10秒
export const MAX_REFRESH_INTERVAL = 300000; // 5分钟

// 初始化存储
export async function initStorage(): Promise<void> {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  if (!data[STORAGE_KEY]) {
    const initialData: StorageData = {
      funds: [],
      groups: getDefaultGroups(),
      settings: {
        refreshInterval: 60000,
        autoRefresh: true,
        theme: 'light'
      }
    };
    await chrome.storage.local.set({
      [STORAGE_KEY]: initialData
    });
  } else {
    // 数据迁移：为旧版本数据添加缺失的字段
    const storageData = data[STORAGE_KEY];
    let needsUpdate = false;

    // 添加默认分组（如果不存在）
    if (!storageData.groups || storageData.groups.length === 0) {
      storageData.groups = getDefaultGroups();
      needsUpdate = true;
    }

    // 添加主题设置（如果不存在）
    if (!storageData.settings.theme) {
      storageData.settings.theme = 'light';
      needsUpdate = true;
    }

    // 验证刷新间隔范围
    const interval = storageData.settings.refreshInterval;
    if (interval < MIN_REFRESH_INTERVAL || interval > MAX_REFRESH_INTERVAL) {
      storageData.settings.refreshInterval = 60000;
      needsUpdate = true;
    }

    if (needsUpdate) {
      await chrome.storage.local.set({ [STORAGE_KEY]: storageData });
    }
  }
}

// 获取默认分组
function getDefaultGroups(): FundGroup[] {
  const now = Date.now();
  return [
    { id: 'group-mixed', name: '混合型', type: 'mixed', createdAt: now },
    { id: 'group-stock', name: '股票型', type: 'stock', createdAt: now },
    { id: 'group-qdii', name: 'QDII', type: 'qdii', createdAt: now },
    { id: 'group-bond', name: '债券型', type: 'bond', createdAt: now }
  ];
}

// 获取所有分组
export async function getGroups(): Promise<FundGroup[]> {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return data[STORAGE_KEY]?.groups || getDefaultGroups();
}

// 保存所有分组
export async function saveGroups(groups: FundGroup[]): Promise<void> {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const storageData: StorageData = data[STORAGE_KEY] || {
    funds: [],
    groups: getDefaultGroups(),
    settings: { refreshInterval: 60000, autoRefresh: true, theme: 'light' }
  };
  storageData.groups = groups;
  await chrome.storage.local.set({ [STORAGE_KEY]: storageData });
}

// 添加分组
export async function addGroup(group: Omit<FundGroup, 'id' | 'createdAt'>): Promise<FundGroup> {
  const groups = await getGroups();
  const newGroup: FundGroup = {
    ...group,
    id: `group-${Date.now()}`,
    createdAt: Date.now()
  };
  groups.push(newGroup);
  await saveGroups(groups);
  return newGroup;
}

// 删除分组
export async function removeGroup(groupId: string): Promise<void> {
  const groups = await getGroups();
  const filtered = groups.filter(g => g.id !== groupId);
  await saveGroups(filtered);

  // 同时清除该分组下所有基金的关联
  const funds = await getFunds();
  const updatedFunds = funds.map(f =>
    f.groupId === groupId ? { ...f, groupId: undefined } : f
  );
  await saveFunds(updatedFunds);
}

// 更新基金分组
export async function updateFundGroup(fundCode: string, groupId: string | undefined): Promise<void> {
  const funds = await getFunds();
  const fund = funds.find(f => f.code === fundCode);
  if (fund) {
    fund.groupId = groupId;
    await saveFunds(funds);
  }
}

// 按分组获取基金
export async function getFundsByGroup(groupId?: string): Promise<FundData[]> {
  const funds = await getFunds();
  if (groupId) {
    return funds.filter(f => f.groupId === groupId);
  }
  return funds;
}

// 获取所有基金
export async function getFunds(): Promise<FundData[]> {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return data[STORAGE_KEY]?.funds || [];
}

// 保存所有基金
export async function saveFunds(funds: FundData[]): Promise<void> {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const storageData: StorageData = data[STORAGE_KEY] || {
    funds: [],
    groups: getDefaultGroups(),
    settings: { refreshInterval: 60000, autoRefresh: true, theme: 'light' }
  };
  storageData.funds = funds;
  await chrome.storage.local.set({ [STORAGE_KEY]: storageData });
}

// 添加基金
export async function addFund(fund: Fund): Promise<void> {
  const funds = await getFunds();
  const fundData: FundData = {
    ...fund,
    netValue: 0,
    estimatedValue: 0,
    dailyGrowth: 0,
    totalValue: 0,
    profitLoss: 0,
    profitLossRate: 0,
    lastUpdate: 0
  };
  funds.push(fundData);
  await saveFunds(funds);
}

// 删除基金
export async function removeFund(code: string): Promise<void> {
  const funds = await getFunds();
  const filtered = funds.filter(f => f.code !== code);
  await saveFunds(filtered);
}

// 更新基金数据
export async function updateFundData(code: string, data: Partial<FundData>): Promise<void> {
  const funds = await getFunds();
  const fund = funds.find(f => f.code === code);
  if (fund) {
    Object.assign(fund, data, { lastUpdate: Date.now() });
    await saveFunds(funds);
  }
}

// 批量更新基金数据
export async function updateMultipleFunds(fundsData: FundData[]): Promise<void> {
  await saveFunds(fundsData);
}

// 获取设置
export async function getSettings() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return data[STORAGE_KEY]?.settings || {
    refreshInterval: 60000,
    autoRefresh: true,
    theme: 'light'
  };
}

// 保存设置
export async function saveSettings(settings: any): Promise<void> {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const storageData: StorageData = data[STORAGE_KEY] || {
    funds: [],
    groups: getDefaultGroups(),
    settings: { refreshInterval: 60000, autoRefresh: true, theme: 'light' }
  };

  // 验证并限制刷新间隔范围
  if (settings.refreshInterval !== undefined) {
    settings.refreshInterval = Math.max(
      MIN_REFRESH_INTERVAL,
      Math.min(MAX_REFRESH_INTERVAL, settings.refreshInterval)
    );
  }

  storageData.settings = {
    ...storageData.settings,
    ...settings
  };
  await chrome.storage.local.set({ [STORAGE_KEY]: storageData });
}

// 导出数据
export async function exportData(): Promise<string> {
  const funds = await getFunds();
  const groups = await getGroups();
  const settings = await getSettings();

  // 只导出基金的基础信息，不包含实时数据
  const fundsForExport: Fund[] = funds.map(fund => ({
    code: fund.code,
    name: fund.name,
    shares: fund.shares,
    costPrice: fund.costPrice,
    currentNetValue: fund.currentNetValue,
    addedAt: fund.addedAt,
    groupId: fund.groupId
  }));

  const exportData: ExportData = {
    version: EXPORT_VERSION,
    exportedAt: Date.now(),
    funds: fundsForExport,
    groups: groups,
    settings: settings
  };

  return JSON.stringify(exportData, null, 2);
}

// 导入数据
export async function importData(jsonString: string): Promise<{ success: boolean; importedCount: number; error?: string }> {
  try {
    const data: ExportData = JSON.parse(jsonString);

    // 验证数据格式
    if (!data.version || !data.exportedAt || !Array.isArray(data.funds)) {
      return { success: false, importedCount: 0, error: '无效的数据格式' };
    }

    // 获取现有数据
    const currentFunds = await getFunds();
    const currentGroups = await getGroups();

    // 合并分组（保留现有分组，添加新分组）
    const existingGroupIds = new Set(currentGroups.map(g => g.id));
    const newGroups = data.groups?.filter(g => !existingGroupIds.has(g.id)) || [];
    const mergedGroups = [...currentGroups, ...newGroups];

    // 合并基金（更新现有基金，添加新基金）
    const existingCodes = new Set(currentFunds.map(f => f.code));
    const mergedFunds = [...currentFunds];
    let importedCount = 0;

    for (const fund of data.funds) {
      if (!fund.code || !fund.name || !fund.shares) {
        continue; // 跳过无效数据
      }

      if (existingCodes.has(fund.code)) {
        // 更新现有基金
        const index = mergedFunds.findIndex(f => f.code === fund.code);
        if (index !== -1) {
          mergedFunds[index] = {
            ...mergedFunds[index],
            ...fund,
            lastUpdate: Date.now()
          };
          importedCount++;
        }
      } else {
        // 添加新基金
        const newFundData: FundData = {
          ...fund,
          netValue: 0,
          estimatedValue: 0,
          dailyGrowth: 0,
          totalValue: 0,
          profitLoss: 0,
          profitLossRate: 0,
          lastUpdate: 0
        };
        mergedFunds.push(newFundData);
        importedCount++;
      }
    }

    // 保存合并后的数据
    await saveGroups(mergedGroups);
    await saveFunds(mergedFunds);

    // 如果导入设置（如果存在）
    if (data.settings) {
      await saveSettings(data.settings);
    }

    return { success: true, importedCount };
  } catch (error) {
    return {
      success: false,
      importedCount: 0,
      error: error instanceof Error ? error.message : '导入失败'
    };
  }
}
