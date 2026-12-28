import { readableDate } from '@/app/helpers/input-sanitization-helpers';
import PageFooter from '@/components/pdf/PageFooter';
import pdfStyles from '@/components/pdf/pdf-styles';
import PdfLogo from '@/components/pdf/PdfLogo';
import { Document, Text, View } from '@react-pdf/renderer'
import PdfPage from '@/components/pdf/PdfPage'
import React from 'react'

function SubContractMaterialIssuedPDF({SubContractMaterialIssuedDetails,organization,dictionary}) {
    const mainColor = organization.settings?.main_color || "#2113AD";
    const lightColor = organization.settings?.light_color || "#bec5da";
    const contrastText = organization.settings?.contrast_text || "#FFFFFF";

  return (
    <Document 
        title={`${SubContractMaterialIssuedDetails.issueNo}`}
        author={`${SubContractMaterialIssuedDetails.creator?.name}`}
        subject={dictionary.projectManagement.materialIssued.subcontractMaterialUsed}
        creator='ProsERP'
        producer='ProsERP'
    >
            <PdfPage organization={organization} size="A4">
                <View style={{ ...pdfStyles.tableRow, marginBottom: 20 }}>
                    <View style={{ flex: 1, maxWidth: (organization?.logo_path ? 130 : 250)}}>
                        <PdfLogo organization={organization}/>
                    </View>
                    <View style={{ flex: 1, textAlign: 'right' }}>
                        <Text style={{...pdfStyles.majorInfo, color: mainColor }}>{dictionary.projectManagement.materialIssued.subcontractMaterialUsed}</Text>
                        <Text style={{ ...pdfStyles.minInfo, }}>{SubContractMaterialIssuedDetails.issueNo}</Text>
                    </View>
                </View>
                <View style={{ ...pdfStyles.tableRow,marginBottom: 10}}>
                    <View style={{ flex: 0.5, padding: 2 }}>
                        <Text style={{...pdfStyles.minInfo, color: mainColor }}>{dictionary.projectManagement.materialIssued.issueDate}</Text>
                        <Text style={{...pdfStyles.minInfo }}>{readableDate(SubContractMaterialIssuedDetails.issue_date, false)}</Text>
                    </View>
                    <View style={{ flex: 1, padding: 2 }}>
                        <Text style={{...pdfStyles.minInfo, color: mainColor }}>{dictionary.projectManagement.materialIssued.project}</Text>
                        <Text style={{...pdfStyles.minInfo }}>{SubContractMaterialIssuedDetails.subcontract.project.name}</Text>
                    </View>
                    <View style={{ flex: 0.5, padding: 2 }}>
                        {SubContractMaterialIssuedDetails.reference && <Text style={{...pdfStyles.minInfo, color: mainColor }}>{dictionary.projectManagement.materialIssued.reference}</Text>}
                        {SubContractMaterialIssuedDetails.reference && <Text style={{...pdfStyles.minInfo }}>{SubContractMaterialIssuedDetails.reference}</Text>}
                    </View>
                </View>
                <View style={{ ...pdfStyles.tableRow,marginBottom: 10}}>
                    <View style={{ flex: 0.5, padding: 2 }}>
                        <Text style={{...pdfStyles.minInfo, color: mainColor }}>{dictionary.projectManagement.materialIssued.subcontractNo}</Text>
                        <Text style={{...pdfStyles.minInfo }}>{SubContractMaterialIssuedDetails.subcontract.subcontractNo}</Text>
                    </View>
                    <View style={{ flex: 1.5, padding: 2 }}>
                        <Text style={{...pdfStyles.minInfo, color: mainColor }}>{dictionary.projectManagement.materialIssued.subcontractorName}</Text>
                        <Text style={{...pdfStyles.minInfo }}>{SubContractMaterialIssuedDetails.subcontract.subcontractor.name}</Text>
                    </View>
                </View>
                <View style={{...pdfStyles.table, minHeight: 200 }}>
                    <View style={pdfStyles.tableRow}>
                        <Text style={{...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText,  flex : 0.3 }}>S/N</Text>
                        <Text style={{...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex : 3 }}>{dictionary.projectManagement.materialIssued.material}</Text>
                        <Text style={{...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex : 0.5 }}>{dictionary.projectManagement.materialIssued.unit}</Text>
                        <Text style={{...pdfStyles.tableHeader, backgroundColor: mainColor, color: contrastText, flex : 0.8 }}>{dictionary.projectManagement.materialIssued.quantity}</Text>
                    </View>
                    {
                        SubContractMaterialIssuedDetails.items.map((item,index) => (
                            <View key={item.id} style={pdfStyles.tableRow}>
                                <Text style={{ ...pdfStyles.tableCell,backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex : 0.3 }}>{index+1}</Text>
                                <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex : 3 }}>{item.product.name}</Text>
                                <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex : 0.5 }}>{item.measurement_unit.symbol}</Text>
                                <Text style={{ ...pdfStyles.tableCell, backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor, flex : 0.8, textAlign : 'right'}}>{item.quantity}</Text>
                            </View>
                        ))
                    }
                </View> 
                {!!SubContractMaterialIssuedDetails?.remarks &&
                    <View style={{ ...pdfStyles.tableRow,marginTop: 5}}>
                        <View style={{ flex: 1}}>
                            <Text style={{...pdfStyles.minInfo, color: mainColor }}>{dictionary.projectManagement.materialIssued.remarks}</Text>
                            <Text style={{...pdfStyles.minInfo }}>{SubContractMaterialIssuedDetails.remarks}</Text>
                        </View>
                    </View>
                }
                <View style={{ ...pdfStyles.tableRow,marginTop: 20}}>
                    <View style={{ flex: 0.4, padding: 2 }}>
                        <Text style={{...pdfStyles.minInfo, color: mainColor, paddingBottom: 10 }}>{dictionary.projectManagement.materialIssued.issuedBy}</Text>
                        <Text style={{...pdfStyles.minInfo }}>{SubContractMaterialIssuedDetails.creator?.name}</Text>
                    </View>
                    <View style={{ flex: 0.4, padding: 2 }}>
                        <Text style={{...pdfStyles.minInfo, color: mainColor, paddingBottom: 10 }}>{dictionary.projectManagement.materialIssued.receivedBy}</Text>
                        <Text style={{...pdfStyles.minInfo, textDecoration: 'underline'}}>
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                        </Text>
                    </View>
                    <View style={{ flex: 0.2, padding: 2 }}>
                        <Text style={{...pdfStyles.minInfo, color: mainColor, paddingBottom: 10, paddingLeft: 3 }}>{dictionary.projectManagement.materialIssued.signature}</Text>
                        <Text style={{...pdfStyles.minInfo, textDecoration: 'underline', paddingLeft: 3}}>
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                        </Text>
                    </View>
                </View>
                <PageFooter/>
            </PdfPage>
    </Document>
  )
}

export default SubContractMaterialIssuedPDF