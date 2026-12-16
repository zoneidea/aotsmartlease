import ExcelJS from "exceljs";
import { z } from "zod";
import { workspaceSchema } from "@/lib/commercialWorkspace";
import { analyticsFiltersSchema, reportIdSchema } from "@/lib/reportCatalog";
import { commercialAnalytics } from "@/lib/commercialAnalytics";
import { reportTable } from "@/lib/reportExport";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const raw = await request.text(); if (raw.length > 8_000_000) return Response.json({error:{message:"Report snapshot too large."}},{status:413});
    const input = z.object({workspace:workspaceSchema,filters:analyticsFiltersSchema,reportId:reportIdSchema}).parse(JSON.parse(raw));
    const data = commercialAnalytics(input.workspace,input.filters);
    const ids = input.reportId === "overview" ? ["overview","revenue","zoning","occupancy","expiry","history","quality"] as const : [input.reportId];
    const tables = ids.map(id=>reportTable(data,id));
    if(tables.reduce((n,t)=>n+t.rows.length,0)>20000)throw new Error("Maximum 20,000 exported rows.");
    const workbook = new ExcelJS.Workbook();
    for(const [index,table] of tables.entries()){
    const sheet = workbook.addWorksheet(ids.length===1?"Report":ids[index],{views:[{state:"frozen",ySplit:4}]});
    sheet.addRow([table.title]);sheet.addRow([`DEMO DATA · As of ${data.asOf} · ${data.basis}`]);sheet.addRow([`Building: ${data.filters.building||"All"}; Floor: ${data.filters.floor}; Calculation month: ${data.calculationMonth}`]);sheet.addRow(table.headers);sheet.addRows(table.rows);
    sheet.getRow(1).font={bold:true,size:15,color:{argb:"FF123D68"}};sheet.getRow(2).alignment={wrapText:true};sheet.getRow(4).font={bold:true,color:{argb:"FFFFFFFF"}};sheet.getRow(4).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF03A9F4"}};
    sheet.autoFilter={from:{row:4,column:1},to:{row:4,column:table.headers.length}};
    sheet.columns.forEach((column,i)=>{column.width=Math.min(45,Math.max(18,table.headers[i]?.length??18));});
    sheet.eachRow((row,n)=>{if(n>4)row.eachCell(cell=>{if(typeof cell.value==="number")cell.numFmt="#,##0.00";else cell.numFmt="@";});});
    }
    return new Response(new Uint8Array(await workbook.xlsx.writeBuffer()),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":`attachment; filename="dmk-${input.reportId}-${data.asOf}.xlsx"`,"Cache-Control":"no-store"}});
  }catch(e){return Response.json({demo:true,error:{message:e instanceof z.ZodError?"Invalid report request.":e instanceof Error?e.message:"Could not export report."}},{status:422});}
}
