import PdfLogo from '@/components/pdf/PdfLogo';
import pdfStyles from '@/components/pdf/pdf-styles';
import { Organization } from '@/types/auth-types';
import { Document, Text, View } from '@react-pdf/renderer';
import PdfPage from '@/components/pdf/PdfPage';
import React from 'react';

// ==================== Types ====================

interface Expense {
  ledger_id: number;
  name: string;
  budgeted: number;
  spent: number;
  increasesWith?: string;
}

interface ProductItem {
  id: number;
  organization?: Organization;
  measurement_unit_id: number;
  quantity: number;
  rate: number;
  exchange_rate?: number;
  product_name?: string;
  product?: { id: number; name: string };
  budget_itemable_id?: number;
  bound_to?: string;
  description?: string;
  unit_symbol?: string;
  measurement_unit?: { id: number; name: string; symbol: string };
  currency?: { id: number; name: string; symbol: string; code: string };
}

interface LedgerItem {
  id: number;
  budget_id: number;
  ledger_id: number;
  currency_id: number;
  exchange_rate: number;
  measurement_unit_id: number;
  quantity: number;
  rate: number;
  bound_to?: string;
  description?: string;
  budget_itemable_id?: number;
  ledger?: { id: number; name: string };
  currency?: { id: number; name: string; symbol: string; code: string };
  measurement_unit?: { id: number; name: string; symbol: string };
}

interface SubcontractTaskItem {
  id: number;
  expense_ledger_id: number;
  project_task_id: number;
  currency_id: number;
  exchange_rate: number;
  quantity?: number;
  rate?: number;
  description?: string;
  project_task?: {
    id: number;
    name?: string;
    label?: string;
    measurement_unit?: { id: number; name: string; symbol: string };
  };
  expense_ledger?: { id: number; name: string };
  currency?: { id: number; name: string; symbol: string; code: string };
}

interface Task {
  id: number;
  label?: string;
  name?: string;
}

interface BudgetDetails {
  name?: string;
  expenses_budgeted?: Expense[];
  product_items?: ProductItem[];
  subcontract_task_items?: SubcontractTaskItem[];
  ledger_items?: LedgerItem[];
}

interface BudgetsPDFProps {
  allTasks: Task[];
  budgetDetails: BudgetDetails;
  baseCurrency?: { code: string };
  withDetails?: boolean;
  groupingMode?: 'default' | 'task';
  hideSummary?: boolean;
  organization: Organization;
  dictionary: any;
}

interface TaskItemGroup<T> {
  key: string;
  title: string;
  items: T[];
}

// ==================== Helper Functions ====================

const formatCurrency = (
  amount: number,
  currencyCode: string = 'USD'
): string => {
  if (isNaN(amount)) return '0.00';
  return amount.toLocaleString('en-US', {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatPercentage = (budgeted: number, spent: number, unbudgetedLabel: string): string => {
  if (budgeted === 0) return unbudgetedLabel;
  const percentage = (spent / budgeted) * 100;
  return `${percentage.toFixed(2)}%`;
};

const getTaskLabel = (task: Task | undefined): string => {
  if (!task) return '';
  return task.label || task.name || '';
};

const getGroupHeading = (group: TaskItemGroup<unknown>, labels: any): React.ReactNode => {
  if (group.key === 'unbound') {
    return (
      <Text style={{ fontStyle: 'italic', fontWeight: 400 }}>
        {labels.unassignedItems}
      </Text>
    );
  }

  return (
    <Text>
      <Text style={{ fontWeight: 700 }}>{labels.boundTo}: </Text>
      <Text style={{ fontWeight: 400 }}>{group.title}</Text>
    </Text>
  );
};

const buildGroupsByTask = <T,>(
  labels: any,
  items: T[],
  allTasks: Task[],
  getTaskId: (item: T) => number | null | undefined,
  getTaskLabelFromItem?: (item: T) => string | undefined,
  isBound?: (item: T) => boolean
): TaskItemGroup<T>[] => {
  const groups = new Map<string, TaskItemGroup<T>>();
  const taskOrder = allTasks.map((task) => Number(task.id));

  const ensureGroup = (key: string, title: string) => {
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        title,
        items: [],
      });
    }

    return groups.get(key);
  };

  items.forEach((item) => {
    const rawTaskId = getTaskId(item);
    const taskIdNum = Number(rawTaskId);
    const hasValidId =
      rawTaskId !== undefined &&
      rawTaskId !== null &&
      !Number.isNaN(taskIdNum) &&
      taskIdNum !== 0;
    const boundCheck = isBound ? isBound(item) : true;
    const hasTask = hasValidId && boundCheck;

    if (!hasTask) {
      ensureGroup('unbound', labels.notBoundToAnyTask)?.items.push(item);
      return;
    }

    const taskId = Number(rawTaskId);
    const task = allTasks.find((entry) => Number(entry.id) === taskId);
    const fallbackLabel = getTaskLabelFromItem?.(item);
    const groupTitle = getTaskLabel(task) || fallbackLabel || labels.taskId.replace('{id}', String(taskId));

    ensureGroup(`task-${taskId}`, groupTitle)?.items.push(item);
  });

  const orderedTaskGroups = taskOrder
    .map((taskId) => groups.get(`task-${taskId}`))
    .filter(Boolean) as TaskItemGroup<T>[];

  const extraTaskGroups = Array.from(groups.values()).filter(
    (group) =>
      group.key !== 'unbound' &&
      !taskOrder.includes(Number(group.key.replace('task-', '')))
  );

  const unboundGroup = groups.get('unbound');

  const orderedGroups = [
    ...orderedTaskGroups,
    ...extraTaskGroups,
    ...(unboundGroup ? [unboundGroup] : []),
  ];

  return orderedGroups.filter((group) => group.items.length > 0);
};

// ==================== Table Components ====================

interface TableColumn {
  key: string;
  label: string;
  flex: number;
  align?: 'left' | 'right' | 'center';
}

interface TableProps {
  columns: TableColumn[];
  data: any[];
  renderCell: (
    item: any,
    column: TableColumn,
    index: number
  ) => React.ReactNode;
  mainColor: string;
  lightColor: string;
  contrastText: string;
  title?: string;
  total?: {
    label: string;
    value: string;
    valueColumnKey?: string;
    valuesByColumn?: Record<string, string>;
  };
}

const PDFTable: React.FC<TableProps> = ({
  columns,
  data,
  renderCell,
  mainColor,
  lightColor,
  contrastText,
  title,
  total,
}) => {
  if (!data || data.length === 0) return null;

  return (
    <>
      {title && (
        <Text
          style={{
            fontSize: 14,
            fontWeight: 700,
            marginTop: 20,
            marginBottom: 4,
          }}
        >
          {title}
        </Text>
      )}
      <View style={{ ...pdfStyles.table, marginTop: 0 }}>
        <View style={pdfStyles.tableRow}>
          <Text
            style={{
              ...pdfStyles.tableHeader,
              backgroundColor: mainColor,
              color: contrastText,
              flex: 0.3,
            }}
          >
            S/N
          </Text>
          {columns.map((col) => (
            <Text
              key={col.key}
              style={{
                ...pdfStyles.tableHeader,
                backgroundColor: mainColor,
                color: contrastText,
                flex: col.flex,
                textAlign: col.align || 'left',
              }}
            >
              {col.label}
            </Text>
          ))}
        </View>
        {data.map((item, idx) => (
          <View key={idx} style={pdfStyles.tableRow}>
            <Text
              style={{
                ...pdfStyles.tableCell,
                backgroundColor: idx % 2 === 0 ? '#FFF' : lightColor,
                flex: 0.3,
              }}
            >
              {idx + 1}
            </Text>
            {columns.map((col) => (
              <View
                key={col.key}
                style={{
                  ...pdfStyles.tableCell,
                  backgroundColor: idx % 2 === 0 ? '#FFF' : lightColor,
                  flex: col.flex,
                  textAlign: col.align || 'left',
                }}
              >
                {renderCell(item, col, idx)}
              </View>
            ))}
          </View>
        ))}

        {total && (
          <View style={pdfStyles.tableRow}>
            <Text
              style={{
                ...pdfStyles.tableHeader,
                backgroundColor: mainColor,
                color: contrastText,
                flex: 0.3,
              }}
            >
              {' '}
            </Text>
            {columns.map((col, idx) => {
              const valueColumnKey = total.valueColumnKey || 'amount';
              const isLabelCell = idx === 0;
              const isValueCell = col.key === valueColumnKey;
              const explicitColumnValue = total.valuesByColumn?.[col.key];

              return (
                <Text
                  key={`total-${col.key}`}
                  style={{
                    ...pdfStyles.tableHeader,
                    backgroundColor: mainColor,
                    color: contrastText,
                    flex: col.flex,
                    textAlign: col.align || 'left',
                    fontWeight:
                      isLabelCell || isValueCell || !!explicitColumnValue
                        ? 700
                        : 400,
                  }}
                >
                  {isLabelCell
                    ? total.label
                    : explicitColumnValue || (isValueCell ? total.value : ' ')}
                </Text>
              );
            })}
          </View>
        )}
      </View>
    </>
  );
};

// ==================== Section Renderers ====================

const renderExpensesTable = (
  labels: any,
  expenses: Expense[],
  mainColor: string,
  lightColor: string,
  contrastText: string,
  baseCurrency?: { code: string }
) => {
  const totalBudgeted = expenses.reduce(
    (total, item) => total + Number(item.budgeted || 0),
    0
  );
  const totalSpent = expenses.reduce(
    (total, item) => total + Number(item.spent || 0),
    0
  );

  const columns: TableColumn[] = [
    { key: 'name', label: labels.expenseName, flex: 2 },
    { key: 'budgeted', label: labels.budgeted, flex: 1.5, align: 'right' },
    { key: 'spent', label: labels.spent, flex: 1.5, align: 'right' },
    { key: 'percent', label: labels.percent, flex: 1, align: 'right' },
  ];

  return (
    <PDFTable
      columns={columns}
      data={expenses}
      mainColor={mainColor}
      lightColor={lightColor}
      contrastText={contrastText}
      total={{
        label: labels.total,
        value: '',
        valuesByColumn: {
          budgeted: formatCurrency(totalBudgeted, baseCurrency?.code),
          spent: formatCurrency(totalSpent, baseCurrency?.code),
          percent: formatPercentage(totalBudgeted, totalSpent, labels.unbudgeted),
        },
      }}
      renderCell={(item: Expense, column) => {
        switch (column.key) {
          case 'name':
            return <Text>{item.name}</Text>;
          case 'budgeted':
            return (
              <Text>{formatCurrency(item.budgeted, baseCurrency?.code)}</Text>
            );
          case 'spent':
            return (
              <Text>{formatCurrency(item.spent, baseCurrency?.code)}</Text>
            );
          case 'percent':
            return <Text>{formatPercentage(item.budgeted, item.spent, labels.unbudgeted)}</Text>;
          default:
            return null;
        }
      }}
    />
  );
};

const renderProductsTable = (
  labels: any,
  products: ProductItem[],
  allTasks: Task[],
  mainColor: string,
  lightColor: string,
  contrastText: string,
  baseCurrency?: { code: string },
  title = labels.products,
  showBoundTo = true
) => {
  const totalProductsAmount = products.reduce((total, item) => {
    const quantity = Number(item.quantity || 0);
    const rate = Number(item.rate || 0);
    const exchangeRate = Number(item.exchange_rate || 1);
    return total + quantity * rate * exchangeRate;
  }, 0);
  const totalCurrencyCode = baseCurrency?.code;

  const columns: TableColumn[] = [
    { key: 'product', label: labels.product, flex: 2.5 },
    { key: 'quantity', label: labels.quantity, flex: 1, align: 'right' },
    { key: 'rate', label: labels.rate, flex: 1, align: 'right' },
    { key: 'amount', label: labels.amount, flex: 1.5, align: 'right' },
  ];

  const renderProductCell = (item: ProductItem, column: TableColumn) => {
    switch (column.key) {
      case 'product': {
        const productName =
          item.product_name || item.product?.name || String(item.id);
        const boundToTask = allTasks?.find(
          (task) => task.id === item?.budget_itemable_id
        );
        const taskLabel = boundToTask ? getTaskLabel(boundToTask) : null;

        return (
          <View>
            <Text>{productName}</Text>
            {taskLabel && showBoundTo && (
              <>
                <Text style={{ fontWeight: 'bold', marginTop: 2 }}>
                  {labels.boundTo}:
                </Text>
                <Text>{taskLabel}</Text>
              </>
            )}
            {item.description && <Text>{`(${item.description})`}</Text>}
          </View>
        );
      }
      case 'quantity': {
        const quantity = Number(item.quantity || 0);
        const unitSymbol =
          item.unit_symbol || item.measurement_unit?.symbol || '';
        return (
          <Text>
            {quantity} {unitSymbol}
          </Text>
        );
      }
      case 'rate': {
        const rate = Number(item.rate || 0);
        const currencyCode = item.currency?.code || baseCurrency?.code;
        return <Text>{formatCurrency(rate, currencyCode)}</Text>;
      }
      case 'amount': {
        const quantity = Number(item.quantity || 0);
        const rate = Number(item.rate || 0);
        const exchangeRate = Number((item as ProductItem).exchange_rate || 1);
        const amount = quantity * rate * exchangeRate;
        return <Text>{formatCurrency(amount, baseCurrency?.code)}</Text>;
      }
      default:
        return null;
    }
  };

  return (
    <PDFTable
      columns={columns}
      data={products}
      title={title}
      mainColor={mainColor}
      lightColor={lightColor}
      contrastText={contrastText}
      total={{
        label: labels.total,
        value: formatCurrency(totalProductsAmount, totalCurrencyCode),
        valueColumnKey: 'amount',
      }}
      renderCell={renderProductCell}
    />
  );
};

const renderLedgerItemsTable = (
  labels: any,
  ledgerItems: LedgerItem[],
  allTasks: Task[],
  mainColor: string,
  lightColor: string,
  contrastText: string,
  baseCurrency?: { code: string },
  title = labels.ledgerItems,
  showBoundTo = true
) => {
  const totalLedgerAmount = ledgerItems.reduce((total, item) => {
    const quantity = Number(item.quantity || 0);
    const rate = Number(item.rate || 0);
    const exchangeRate = Number(item.exchange_rate || 1);
    return total + quantity * rate * exchangeRate;
  }, 0);
  const totalCurrencyCode = baseCurrency?.code;

  const columns: TableColumn[] = [
    { key: 'expense', label: labels.expense, flex: 2.5 },
    { key: 'quantity', label: labels.quantity, flex: 1, align: 'right' },
    { key: 'rate', label: labels.rate, flex: 1, align: 'right' },
    { key: 'amount', label: labels.amount, flex: 1.5, align: 'right' },
  ];

  const renderLedgerCell = (item: LedgerItem, column: TableColumn) => {
    switch (column.key) {
      case 'expense': {
        const ledgerName = item.ledger?.name || String(item.ledger_id);
        const boundToTask = allTasks?.find(
          (task) => task.id === item?.budget_itemable_id
        );
        const taskLabel = boundToTask ? getTaskLabel(boundToTask) : null;

        return (
          <View>
            <Text>{ledgerName}</Text>
            {taskLabel && showBoundTo && (
              <>
                <Text style={{ fontWeight: 'bold', marginTop: 2 }}>
                  {labels.boundTo}:
                </Text>
                <Text>{taskLabel}</Text>
              </>
            )}
            {item.description && <Text>{`(${item.description})`}</Text>}
          </View>
        );
      }
      case 'quantity': {
        const quantity = Number(item.quantity || 0);
        const unitSymbol = item.measurement_unit?.symbol || '';
        return (
          <Text>
            {quantity} {unitSymbol}
          </Text>
        );
      }
      case 'rate': {
        const rate = Number(item.rate || 0);
        const currencyCode = item.currency?.code || baseCurrency?.code;
        return <Text>{formatCurrency(rate, currencyCode)}</Text>;
      }
      case 'amount': {
        const quantity = Number(item.quantity || 0);
        const rate = Number(item.rate || 0);
        const exchangeRate = Number(item.exchange_rate || 1);
        const amount = quantity * rate * exchangeRate;
        return <Text>{formatCurrency(amount, baseCurrency?.code)}</Text>;
      }
      default:
        return null;
    }
  };

  return (
    <PDFTable
      columns={columns}
      data={ledgerItems}
      title={title}
      mainColor={mainColor}
      lightColor={lightColor}
      contrastText={contrastText}
      total={{
        label: labels.total,
        value: formatCurrency(totalLedgerAmount, totalCurrencyCode),
        valueColumnKey: 'amount',
      }}
      renderCell={renderLedgerCell}
    />
  );
};

const renderSubcontractTasksTable = (
  labels: any,
  tasks: SubcontractTaskItem[],
  mainColor: string,
  lightColor: string,
  contrastText: string,
  baseCurrency?: { code: string },
  title = labels.subcontractTasks
) => {
  const totalSubcontractAmount = tasks.reduce((total, item) => {
    const quantity = Number(item.quantity || 0);
    const rate = Number(item.rate || 0);
    const exchangeRate = Number(item.exchange_rate || 1);
    return total + quantity * rate * exchangeRate;
  }, 0);
  const totalCurrencyCode = baseCurrency?.code;

  const columns: TableColumn[] = [
    { key: 'taskName', label: labels.task, flex: 1.5 },
    { key: 'expenseName', label: labels.expense, flex: 1 },
    { key: 'quantity', label: labels.quantity, flex: 1, align: 'right' },
    { key: 'rate', label: labels.rate, flex: 1, align: 'right' },
    { key: 'amount', label: labels.amount, flex: 1.5, align: 'right' },
  ];

  const renderTaskCell = (item: SubcontractTaskItem, column: TableColumn) => {
    switch (column.key) {
      case 'taskName': {
        const name = item.project_task?.name || item.project_task?.label || '';
        const description = item.description || '';
        return (
          <View>
            <Text>{name}</Text>
            {description && <Text>{`(${description})`}</Text>}
          </View>
        );
      }
      case 'expenseName':
        return <Text>{item.expense_ledger?.name || ''}</Text>;
      case 'quantity': {
        const quantity = Number(item.quantity || 0);
        const unitSymbol = item.project_task?.measurement_unit?.symbol || '';
        return (
          <Text>
            {quantity} {unitSymbol}
          </Text>
        );
      }
      case 'rate': {
        const rate = Number(item.rate || 0);
        const currencyCode = item.currency?.code || baseCurrency?.code;
        return <Text>{formatCurrency(rate, currencyCode)}</Text>;
      }
      case 'amount': {
        const quantity = Number(item.quantity || 0);
        const rate = Number(item.rate || 0);
        const exchangeRate = Number(item.exchange_rate || 1);
        const amount = quantity * rate * exchangeRate;
        return <Text>{formatCurrency(amount, baseCurrency?.code)}</Text>;
      }
      default:
        return null;
    }
  };

  return (
    <PDFTable
      columns={columns}
      data={tasks}
      title={title}
      mainColor={mainColor}
      lightColor={lightColor}
      contrastText={contrastText}
      total={{
        label: labels.total,
        value: formatCurrency(totalSubcontractAmount, totalCurrencyCode),
        valueColumnKey: 'amount',
      }}
      renderCell={renderTaskCell}
    />
  );
};

// ==================== Main Component ====================

const BudgetsPDF: React.FC<BudgetsPDFProps> = ({
  allTasks,
  budgetDetails,
  baseCurrency,
  withDetails,
  groupingMode = 'default',
  organization,
  dictionary,
}) => {
  const labels = dictionary.projectManagement.budgets.preview;
  const mainColor = organization.settings?.main_color || '#2113AD';
  const lightColor = organization.settings?.light_color || '#bec5da';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';

  const ledgerGroups = buildGroupsByTask(
    labels,
    budgetDetails.ledger_items || [],
    allTasks || [],
    (item) => item.budget_itemable_id,
    undefined,
    (item) => item.bound_to === 'ProjectTask' && !!item.budget_itemable_id
  );
  const productGroups = buildGroupsByTask(
    labels,
    budgetDetails.product_items || [],
    allTasks || [],
    (item) => item.budget_itemable_id,
    undefined,
    (item) => item.bound_to === 'ProjectTask' && !!item.budget_itemable_id
  );
  const subcontractGroups = buildGroupsByTask(
    labels,
    budgetDetails.subcontract_task_items || [],
    allTasks || [],
    (item) => item.project_task_id || item.project_task?.id,
    (item) => item.project_task?.label || item.project_task?.name
  );

  return (
    <Document subject='Budget Details PDF' producer='ProsERP'>
      <PdfPage organization={organization} size='A4'>
        {/* Header Section */}
        <View style={pdfStyles.table}>
          <View style={{ ...pdfStyles.tableRow, marginBottom: 20 }}>
            <View style={{ flex: 1, maxWidth: 120 }}>
              <PdfLogo organization={organization} />
            </View>
            <View style={{ flex: 1, textAlign: 'right' }}>
              <Text style={{ ...pdfStyles.majorInfo, color: mainColor }}>
                {labels.budgetDetails}
              </Text>
              <Text style={pdfStyles.minInfo}>
                {budgetDetails.name || labels.unnamedBudget}
              </Text>
            </View>
          </View>
        </View>

        {/* Details Section */}
        {!withDetails &&
          budgetDetails.expenses_budgeted &&
          renderExpensesTable(
            labels,
            budgetDetails.expenses_budgeted,
            mainColor,
            lightColor,
            contrastText,
            baseCurrency
          )}

        {withDetails && groupingMode !== 'task' && (
          <>
            {budgetDetails.ledger_items &&
              renderLedgerItemsTable(
                labels,
                budgetDetails.ledger_items,
                allTasks,
                mainColor,
                lightColor,
                contrastText,
                baseCurrency
              )}
            {budgetDetails.product_items &&
              renderProductsTable(
                labels,
                budgetDetails.product_items,
                allTasks,
                mainColor,
                lightColor,
                contrastText,
                baseCurrency
              )}
            {budgetDetails.subcontract_task_items &&
              renderSubcontractTasksTable(
                labels,
                budgetDetails.subcontract_task_items,
                mainColor,
                lightColor,
                contrastText,
                baseCurrency
              )}
          </>
        )}

        {withDetails && groupingMode === 'task' && (
          <>
            {ledgerGroups.length > 0 && (
              <View style={{ marginTop: 16 }}>
                <Text
                  style={{ fontSize: 14, fontWeight: 700, color: mainColor }}
                >
                  {labels.ledgerItems}
                </Text>
                {ledgerGroups.map((group) => (
                  <View key={`ledger-${group.key}`} style={{ marginTop: 10 }}>
                    <View style={{ ...pdfStyles.minInfo }}>
                      {getGroupHeading(group, labels)}
                    </View>
                    {renderLedgerItemsTable(
                      labels,
                      group.items,
                      allTasks,
                      mainColor,
                      lightColor,
                      contrastText,
                      baseCurrency,
                      '',
                      false
                    )}
                  </View>
                ))}
              </View>
            )}

            {productGroups.length > 0 && (
              <View style={{ marginTop: 18 }}>
                <Text
                  style={{ fontSize: 14, fontWeight: 700, color: mainColor }}
                >
                  {labels.products}
                </Text>
                {productGroups.map((group) => (
                  <View key={`product-${group.key}`} style={{ marginTop: 10 }}>
                    <View style={{ ...pdfStyles.minInfo }}>
                      {getGroupHeading(group, labels)}
                    </View>
                    {renderProductsTable(
                      labels,
                      group.items,
                      allTasks,
                      mainColor,
                      lightColor,
                      contrastText,
                      baseCurrency,
                      '',
                      false
                    )}
                  </View>
                ))}
              </View>
            )}

            {subcontractGroups.length > 0 && (
              <View style={{ marginTop: 18 }}>
                <Text
                  style={{ fontSize: 14, fontWeight: 700, color: mainColor }}
                >
                  {labels.subcontractTasks}
                </Text>
                {subcontractGroups.map((group) => (
                  <View
                    key={`subcontract-${group.key}`}
                    style={{ marginTop: 10 }}
                  >
                    <View style={{ ...pdfStyles.minInfo }}>
                      {getGroupHeading(group, labels)}
                    </View>
                    {renderSubcontractTasksTable(
                      labels,
                      group.items,
                      mainColor,
                      lightColor,
                      contrastText,
                      baseCurrency,
                      ''
                    )}
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </PdfPage>
    </Document>
  );
};

export default BudgetsPDF;
