'use client'

import { useDictionary } from '@/app/[lang]/contexts/DictionaryContext';
import JumboCardQuick from '@jumbo/components/JumboCardQuick/JumboCardQuick';
import { Dialog, Grid, Typography, useMediaQuery } from '@mui/material';
import React, { useState, ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { AssessmentOutlined, AccountBalanceWalletOutlined, EmojiEventsOutlined, LeaderboardOutlined, ListAltOutlined, SummarizeOutlined } from '@mui/icons-material';
import SalesManifest from './salesManifest/SalesManifest';
import SalesPerformance from './salesPerformance/SalesPerformance';
import StakeholderSelectProvider from '../../masters/stakeholders/StakeholderSelectProvider';
import CashierReport from '../../accounts/reports/cashierReport/CashierReport';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMoneyBill1 } from '@fortawesome/free-regular-svg-icons';
import LedgerSelectProvider from '../../accounts/ledgers/forms/LedgerSelectProvider';
import SalesAndCashSummary from './salesAndCashSummary/SalesAndCashSummary';
import { useJumboAuth } from '@/app/providers/JumboAuthProvider';
import { useJumboTheme } from '@jumbo/components/JumboTheme/hooks';
import { MODULES } from '@/utilities/constants/modules';
import UnsubscribedAccess from '@/shared/Information/UnsubscribedAccess';
import { PERMISSIONS } from '@/utilities/constants/permissions';
import UnauthorizedAccess from '@/shared/Information/UnauthorizedAccess';
import CurrencySelectProvider from '../../masters/Currencies/CurrencySelectProvider';
import ProductSalesReportDialog from '../counter/ProductSalesReportDialog';
import TopProductsReport from './topProducts/TopProductsReport';
import DebtorsDailyBalances from './debtorsDailyBalances/DebtorsDailyBalances';
import PageLoadingSkeleton from '@/shared/ProgressIndicators/PageLoadingSkeleton';

function SalesReports() {
    const dictionary = useDictionary();
    const searchParams = useSearchParams();
    const [openCashierReport, setOpenCashierReport] = useState<boolean>(false);
    const [openSalesAndCashSummary, setOpenSalesAndCashSummary] = useState<boolean>(false);
    const [openSalesManifest, setOpenSalesManifest] = useState<boolean>(false);
    const [openSalesPerformance, setOpenSalesPerformance] = useState<boolean>(false);
    const [openProductSalesReport, setOpenProductSalesReport] = useState<boolean>(false);
    const [openTopProducts, setOpenTopProducts] = useState<boolean>(false);
    const [openDebtorsDailyBalances, setOpenDebtorsDailyBalances] = useState<boolean>(false);
    const [report, setReport] = useState<ReactNode>(null);
    const { checkOrganizationPermission, organizationHasSubscribed } = useJumboAuth();
    
    // Screen handling constants
    const { theme } = useJumboTheme();
    const belowLargeScreen = useMediaQuery(theme.breakpoints.down('lg'));

    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => {
       setMounted(true);
    }, []);

    // Auto-open report dialog if ?report= param is present
    React.useEffect(() => {
        if (!mounted) return;
        const reportParam = searchParams.get('report');
        if (!reportParam) return;
        if (reportParam === 'cashier-report') {
            setReport(<CashierReport setOpenCashierReport={setOpenCashierReport} />);
            setOpenCashierReport(true);
        } else if (reportParam === 'sales-manifest') {
            setReport(<SalesManifest setOpenSalesManifest={setOpenSalesManifest} />);
            setOpenSalesManifest(true);
        } else if (reportParam === 'sales-cash-summary') {
            setReport(<SalesAndCashSummary setOpenSalesAndCashSummary={setOpenSalesAndCashSummary} />);
            setOpenSalesAndCashSummary(true);
        } else if (reportParam === 'sales-performance') {
            setReport(<SalesPerformance setOpenSalesPerformance={setOpenSalesPerformance} />);
            setOpenSalesPerformance(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mounted, searchParams]);

    if (!mounted) return <PageLoadingSkeleton />;

    if (!organizationHasSubscribed(MODULES.POINT_OF_SALE)) {
        return <UnsubscribedAccess modules={'Point of Sale (POS)'} />;
    }

    if (!checkOrganizationPermission(PERMISSIONS.SALES_REPORTS)) {
        return <UnauthorizedAccess />;
    }

    return (
        <React.Fragment>
            <LedgerSelectProvider>
                <StakeholderSelectProvider>
                    <Dialog 
                        scroll={belowLargeScreen ? 'body' : 'paper'} 
                        fullScreen={belowLargeScreen} 
                        fullWidth 
                        maxWidth={openSalesAndCashSummary ? 'md' : 'lg'}
                        open={openCashierReport || openSalesManifest || openSalesAndCashSummary || openSalesPerformance}
                    >
                        {report}
                    </Dialog>
                    <CurrencySelectProvider>
                        <ProductSalesReportDialog
                            open={openProductSalesReport}
                            onClose={() => setOpenProductSalesReport(false)}
                        />
                        <DebtorsDailyBalances
                            open={openDebtorsDailyBalances}
                            onClose={() => setOpenDebtorsDailyBalances(false)}
                        />
                    </CurrencySelectProvider>
                    <TopProductsReport open={openTopProducts} onClose={() => setOpenTopProducts(false)} />
                    <Typography variant={'h4'} mb={2}>{dictionary.reports.posReports.title}</Typography>
                    <JumboCardQuick sx={{ height: '100%' }}>
                        <Grid container textAlign={'center'} columnSpacing={2} rowSpacing={2}>
                            {/* Cashier Report Card */}
                            <Grid 
                                sx={{ 
                                    cursor: 'pointer',
                                    '&:hover': {
                                        bgcolor: 'action.hover',
                                    }
                                }} 
                                size={{xs: 6, md: 3, lg: 2}}
                                p={1}
                                textAlign={'center'}
                                onClick={() => {
                                    setReport(<CashierReport setOpenCashierReport={setOpenCashierReport} />);
                                    setOpenCashierReport(true);
                                }}
                            >
                                <FontAwesomeIcon 
                                    size='lg' 
                                    icon={faMoneyBill1}  
                                    style={{ fontSize: '48px' }}
                                />
                                <Typography>{dictionary.reports.posReports.cashierReport}</Typography>
                            </Grid>

                            {/* Sales Manifest Card */}
                            <Grid 
                                sx={{ 
                                    cursor: 'pointer',
                                    '&:hover': {
                                        bgcolor: 'action.hover',
                                    }
                                }} 
                                size={{xs: 6, md: 3, lg: 2}}
                                p={1}
                                textAlign={'center'}
                                onClick={() => {
                                    setReport(<SalesManifest setOpenSalesManifest={setOpenSalesManifest} />);
                                    setOpenSalesManifest(true);
                                }}
                            >
                                <ListAltOutlined sx={{ fontSize: '40px' }} />
                                <Typography>{dictionary.reports.posReports.salesManifestCard}</Typography>
                            </Grid>

                            {/* Sales & Cash Summary Card */}
                            <Grid 
                                sx={{ 
                                    cursor: 'pointer',
                                    '&:hover': {
                                        bgcolor: 'action.hover',
                                    }
                                }} 
                                size={{xs: 6, md: 3, lg: 2}}
                                p={1}
                                textAlign={'center'}
                                onClick={() => {
                                    setReport(<SalesAndCashSummary setOpenSalesAndCashSummary={setOpenSalesAndCashSummary} />);
                                    setOpenSalesAndCashSummary(true);
                                }}
                            >
                                <SummarizeOutlined sx={{ fontSize: '40px' }} />
                                <Typography>{dictionary.reports.posReports.salesAndCashSummaryCard}</Typography>
                            </Grid>

                            {/* Sales Performance Card */}
                            <Grid
                                sx={{
                                    cursor: 'pointer',
                                    '&:hover': {
                                        bgcolor: 'action.hover',
                                    }
                                }}
                                size={{xs: 6, md: 3, lg: 2}}
                                p={1}
                                textAlign={'center'}
                                onClick={() => {
                                    setReport(<SalesPerformance setOpenSalesPerformance={setOpenSalesPerformance} />);
                                    setOpenSalesPerformance(true);
                                }}
                            >
                                <LeaderboardOutlined sx={{ fontSize: '40px' }} />
                                <Typography>{dictionary.reports.posReports.salesPerformanceCard}</Typography>
                            </Grid>

                            {/* Product Sales Report Card */}
                            <Grid
                                sx={{
                                    cursor: 'pointer',
                                    '&:hover': {
                                        bgcolor: 'action.hover',
                                    }
                                }}
                                size={{xs: 6, md: 3, lg: 2}}
                                p={1}
                                textAlign={'center'}
                                onClick={() => setOpenProductSalesReport(true)}
                            >
                                <AssessmentOutlined sx={{ fontSize: '40px' }} />
                                <Typography>{dictionary.reports.posReports.productSalesReportCard}</Typography>
                            </Grid>

                            {/* Top Products Card */}
                            <Grid
                                sx={{
                                    cursor: 'pointer',
                                    '&:hover': {
                                        bgcolor: 'action.hover',
                                    }
                                }}
                                size={{xs: 6, md: 3, lg: 2}}
                                p={1}
                                textAlign={'center'}
                                onClick={() => setOpenTopProducts(true)}
                            >
                                <EmojiEventsOutlined sx={{ fontSize: '40px' }} />
                                <Typography>{dictionary.reports.posReports.topProductsCard}</Typography>
                            </Grid>

                            {/* Debtors Daily Balances Card */}
                            <Grid
                                sx={{
                                    cursor: 'pointer',
                                    '&:hover': {
                                        bgcolor: 'action.hover',
                                    }
                                }}
                                size={{xs: 6, md: 3, lg: 2}}
                                p={1}
                                textAlign={'center'}
                                onClick={() => setOpenDebtorsDailyBalances(true)}
                            >
                                <AccountBalanceWalletOutlined sx={{ fontSize: '40px' }} />
                                <Typography>{dictionary.reports.posReports.debtorsDailyBalancesCard}</Typography>
                            </Grid>
                        </Grid>
                    </JumboCardQuick>
                </StakeholderSelectProvider>
            </LedgerSelectProvider>
        </React.Fragment>
    );
}

export default SalesReports;