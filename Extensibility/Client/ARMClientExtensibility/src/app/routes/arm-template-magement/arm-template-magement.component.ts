import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, of } from "rxjs";
import { SVGIcon, fileCsvIcon, downloadIcon, fileExcelIcon } from "@progress/kendo-svg-icons";
import { FileRestrictions } from "@progress/kendo-angular-upload";
import * as XLSX from 'xlsx';
import { TreeItem } from "@progress/kendo-angular-treeview";
import { RowClassArgs } from "@progress/kendo-angular-grid";
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
@Component({
  selector: "app-arm-template-magement",
  templateUrl: "arm-template-magement.component.html",
  styleUrls: ["arm-template-magement.component.css"],
  encapsulation: ViewEncapsulation.None
})
export class ARMTemplateManagementComponent implements OnInit {
  public contextInfo: string;

  private contextInfoResponse: IContextInfo;

  /* added */
  public fileCsvSVG: SVGIcon = fileCsvIcon;
  public downloadSVG: SVGIcon = downloadIcon;
  public excelSVG: SVGIcon = fileExcelIcon;

  public classPropertyList: any[] = [];
  public selectedClassPropertyList: any[] = [];
  public tagClassification: any[] = [];
  public tagClassification2: any[] = [];
  public tagClassificationLevel3List: any[] = [];
  public expandedKeys: any[] = [];
  public checkedKeys: any[] = [];
  public selectedKeys: any[] = [];
  public children = (dataitem: any): Observable<any[]> => of(dataitem.ClassificationExpansions);
  public hasChildren = (dataitem: any): boolean => !!dataitem.ClassificationExpansions;

  public dialogOpened = false;
  public files: Array<File>;
  public allowedExtensions: string[] = [".xlsx", ".xls"];
  public uploadValidationMessage: string = "";

  public propertyGridData: any[] = [];

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  ngOnInit(): void {
    this.clientCommunicationService.getContextInformation().subscribe(
      (contextInfo: IContextInfo) => {
        this.contextInfoResponse = contextInfo;
        this.contextInfo = JSON.stringify(contextInfo, undefined, "  ");
      },
      (error) => {
        this.clientCommunicationService.showLoadingIndicator(false);
        this.messageService.add({
          severity: "error",
          summary: "Error",
          detail: error,
          sticky: true
        });
      }
    );

    this.GetClassificationTree().subscribe(
      (response) => {
        this.tagClassification.push(response);
        this.tagClassification2 = this.flattenClassificationList(this.tagClassification);
        this.clientCommunicationService.showLoadingIndicator(false);
        if (this.tagClassification.length > 0) {
          this.expandedKeys = this.getInitialExpandedKeyByClassificationLevel2(this.tagClassification);
          this.tagClassificationLevel3List = this.getTagClassificationLevel3List(this.tagClassification);
        }
      },
      (error) => {
        console.error('Error:', error);
        this.clientCommunicationService.showLoadingIndicator(false);
      }
    );

    this.getCompletenessTagProperty().subscribe(
      (response) => {
        this.classPropertyList = response;
      },
      (error) => {
        console.error('Error:', error);
        this.clientCommunicationService.showLoadingIndicator(false);
      }
    );
  }

  private GetClassificationTree(): Observable<any> {
    this.clientCommunicationService.showLoadingIndicator(true);
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/GetClassificationTree`;

    const headers = { Classification: "FTC_TAG_1", FilterInterfaces: ["IFDWTagClass"], PropertyComparisonForExpansionEdge: "IObject~UID~=~ENV.TAGCLASSIFICATIONSINCREATECONFIG_OR_ALL" };

    return this.httpClient
    .post<any>(
      url,
      headers,
      {
        headers: new HttpHeaders({
          "Content-Type": "application/json",
          Accept: "application/json, text/plain, */*",
        }),
      }
    );
  }

  public onButtonClick(): void {
    if (this.selectedKeys.length == 0) {
      alert("Please select a tag classification level 3.");
    } else {
      if (this.tagClassificationLevel3List.includes(this.selectedKeys[0])) {
        console.log(this.tagClassificationLevel3List.toString());
        this.downloadTemplate();
      } else {
        alert("Please select a tag classification level 3.");
      }
    }

    const includeTagData = window.confirm("Do you want to extract the template including existing tag data?");

    this.createAndExportTemplate(selectedButtonText === "Export mandatory properties only", includeTagData)
  }

  private async createAndExportTemplate(mandatoryOnly: boolean, includeTagData: boolean) {
    this.clientCommunicationService.showLoadingIndicator(true);

    let _workbook: ExcelJS.Workbook;

    // create workbook
    _workbook = await this.createWorkbook(mandatoryOnly, includeTagData);

    // Set File Name
    const datePipe = new DatePipe('en-US');
    const formattedDate = datePipe.transform(new Date(), 'yyyyMMdd-HHmmss');
    const classificationName = this.getDisplayNameByUID(this.selectedKeys[0]);
    const fileName = `Tag_Template_${classificationName}_${formattedDate}.xlsx`;

    this.exportTemplate(_workbook, fileName);

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  private downloadTemplate() {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Sheet');

    // uniquePropertyList
    const currentClassLevel3Name = this.getDisplayNameByUID(this.selectedKeys[0]);
    const uniquePropertyList: any[] = this.getUniquePropertyListForClassLevel3(mandatoryOnly);

    // 1. 헤더 컬럼 세팅
    const columns: string[]= ["Tag Number", "Type", ...uniquePropertyList.map(x => x.PROPERTY_DISPLAYNAME)];
    for (let i = 1; i <= uniquePropertyList.length + 2; i++) {
      worksheet.getColumn(i).width = 25;
    }

    const columnRow = worksheet.addRow(columns);
    columnRow.eachCell((cell) => {
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'D3D3D3' }
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });

    // 2. 참조용 클래스별 속성 세팅
    let classRefData: any[] = [];
    const uniqueSubClassNameList = [...new Set(this.selectedClassPropertyList.map(item => item.CLASS_NAME))].sort();

    for (const classProperty of uniqueSubClassNameList) {
      let newRow: any = {};
      newRow["parentClass"] = currentClassLevel3Name;
      newRow["class"] = classProperty;
      for (const propertyObj of uniquePropertyList) {
        const find = this.selectedClassPropertyList.find(
          x => x.CLASS_NAME === newRow["class"] && x.PROPERTY_DISPLAYNAME === propertyObj.PROPERTY_DISPLAYNAME && x.IS_MANDATORY === "Y");
        newRow[propertyObj.PROPERTY_DISPLAYNAME] = find? "R" : "";
      }
      classRefData.push(newRow);
    }

    classRefData.forEach((item) => {
      const rowData = [
        item.parentClass,
        item.class,
        ...uniquePropertyList.map(propertyObj => item[propertyObj.PROPERTY_DISPLAYNAME] || "")
      ];

      const row = worksheet.addRow(rowData);
      row.eachCell((cell) => {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFFE0' }
        };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      });
    });

    worksheet.mergeCells(`A2:A${classRefData.length + 1}`);

    // 3. 태그 데이터 세팅
    if (includeTagData) {
      try {
        let tagData: any[] = [];
        const dataResult = await firstValueFrom(this.getCompletenessTagDetails(uniqueSubClassNameList, ["Name", ...uniquePropertyList.map(x => x.PROPERTY_UID)]));

        const uniqueTagTypes: string[] = Array.from(new Set(dataResult.map(item => item["CLASS_NAME"])));
        const uniqueTagData = Array.from(
          new Map(dataResult.map(item => [`${item.NAME}-${item.CLASS_NAME}`, item])).values()
        ).map(item => ({
          NAME: item.NAME,
          CLASS_NAME: item.CLASS_NAME
        }));

        const sortedDataResult = uniqueTagData.sort((a, b) => a.NAME.localeCompare(b.NAME));

        for (const tag of sortedDataResult) {
          let newRow: any = {};
          newRow["Tag Number"] = tag["NAME"];
          newRow["Type"] = tag["CLASS_NAME"];
          for (const propertyObj of uniquePropertyList) {
            const find = dataResult.find(x => x["NAME"] === newRow["Tag Number"] && x.PROPERTY_UID === propertyObj.PROPERTY_UID);
            const value = find? find.PROPERTY_UOM? `${find.PROPERTY_VALUE} ${find.PROPERTY_UOM}` : `${find.PROPERTY_VALUE}` : "";
            newRow[propertyObj.PROPERTY_DISPLAYNAME] = value;
          }
          tagData.push(newRow);
        }

        tagData.forEach((item) => {
          const dataRow = [
            item["Tag Number"],
            item["Type"],
            ...uniquePropertyList.map(propertyObj => item[propertyObj.PROPERTY_DISPLAYNAME] || "")
          ];

          const row = worksheet.addRow(dataRow);
          row.eachCell((cell) => {
            cell.alignment = { vertical: 'middle' };
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
          });
        });

        // reference row's type to color blue if tag data exists
        if (uniqueTagTypes.length > 0) {
          for (let rowIndex = 2; rowIndex <= classRefData.length + 1; rowIndex++) {
            const cell = worksheet.getCell(`B${rowIndex}`);

            if (uniqueTagTypes.includes(cell.value as string)) {
              cell.font = { color: { argb: '0000FF' } };
            }
          }
        }
      } catch (error) {
        console.error('Error:', error);
      }
    }

    return workbook;
  }

  private exportTemplate(workbook: ExcelJS.Workbook, fileName: string) {
    const _workbook = workbook;

    workbook.xlsx.writeBuffer().then((buffer: any) => {
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      saveAs(blob, `test.xlsx`);
    });
  }

  public getDisplayNameByUID(classUid: string): string {
    return this.tagClassification2.find(item => item.UID === classUid)?.Name ?? "N/A";
  }

  public getInitialExpandedKeyByClassificationLevel2(classification: any): string[] {
    let uids: string[] = [];

    classification.forEach(item => {
      if (item.Level < 3) {
        uids.push(item.UID);
      }

      if (item.ClassificationExpansions) {
        uids = uids.concat(this.getInitialExpandedKeyByClassificationLevel2(item.ClassificationExpansions));
      }
    });

    return uids;
  }

  public getTagClassificationLevel3List(classification: any): string[] {
    let uids: string[] = [];

    classification.forEach(item => {
      if (item.Level === 3) {
        uids.push(item.UID);
      }

      if (item.ClassificationExpansions) {
        uids = uids.concat(this.getTagClassificationLevel3List(item.ClassificationExpansions));
      }
    });

    return uids;
  }


  public flattenClassificationList(data: any[]): any[] {
    let result: any[] = [];

    for (const item of data) {
      result.push(item);

      if (item.ClassificationExpansions) {
        result = result.concat(this.flattenClassificationList(item.ClassificationExpansions));
      }
    }

    return result;
  }

  public onSelectionChange(event: TreeItem) {
    this.selectedClassPropertyList = [];
    let _selectedClassPropertyList = [];

    const expandedClassList: any[] = this.getExpandedItems(event.dataItem);

    if (expandedClassList[0].UID === "FTC_TAG_1") return;

    _selectedClassPropertyList = this.classPropertyList.filter(item =>
      expandedClassList.some(expandedItem => expandedItem.UID === item.CLASS_UID)
    );

    for (const classProperty of _selectedClassPropertyList) {
      classProperty["CLASS_LEVEL"] = expandedClassList.filter(item => item.UID === classProperty.CLASS_UID).map(item => item.Level).toString();
    }

    _selectedClassPropertyList.sort((a, b) => {
      if (a.CLASS_LEVEL !== b.CLASS_LEVEL) {
        return a.CLASS_LEVEL - b.CLASS_LEVEL;
      }

      if (b.CLASS_NAME !== a.CLASS_NAME) {
        return b.CLASS_NAME.localeCompare(a.CLASS_NAME);
      }

      return b.PROPERTY_UID.localeCompare(a.PROPERTY_UID);
    });

    this.selectedClassPropertyList = _selectedClassPropertyList;
  }

  private getExpandedItems(item: any): any[] {
    let result: any[] = [];

    result.push({ UID: item.UID, Name: item.Name, Level: item.Level });

    if (item.ClassificationExpansions) {
      item.ClassificationExpansions.forEach(subItem => {
        result = result.concat(this.getExpandedItems(subItem));
      });
    }

    return result;
  }

  public rowCallback = (context: RowClassArgs) => {
    if (context.dataItem.IS_MANDATORY === "Y") {
      return { highlight: true };
    } else {
      return {};
    }
  };

  public getCompletenessTagProperty(): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/CompletenessProperty`;
    return this.httpClient.get<any[]>(url);
  }

  /* File dialog */
  public dialogClose(status: string): void {
    if (status === "yes") {
      if (this.isFileSelectionValid()) {
        this.dialogOpened = false;
        this.convertToCSV();
      }
    } else {
      this.dialogOpened = false;
    }
  }

  public dialogOpen(): void {
    this.dialogOpened = true;
    this.uploadValidationMessage = "";
    this.files = null;
  }

  public isFileSelectionValid(): boolean {
    this.uploadValidationMessage = "";

    if (!this.files || this.files.length === 0) {
      this.uploadValidationMessage = "Please attach a file.";
      return false;
    }

    if (this.files.length > 1) {
      this.uploadValidationMessage = "Please attach only one file.";
      return false;
    }

    if (this.files.length === 1) {
      const fileName = this.files[0].name;
      const fileExtension = fileName.split('.').pop()?.toLowerCase();

      if (!this.allowedExtensions.includes("." + fileExtension)) {
        this.uploadValidationMessage = "Only file in XLSX or XLS format is supported.";
        return false;
      }
      else {
        return true;
      }
    }

    return false;
  }

  public onConvertClicked() {
    this.fileInput.nativeElement.click();
  }

  public onFileSelected(event: Event) {
    const supportedFileExtensionList: string[] = ["xlsx"];
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      const fileExtension = this.getFileExtensionFromFile(file);
      input.value = '';
      if (supportedFileExtensionList.includes(fileExtension)) {
        this.readExcelAndExportInvertedTemplate(file);
      } else {
        this.clientCommunicationService.showMessage("Only file in XLSX format is supported.");
      }
    }
  }

  private getFileExtensionFromFile(file: File): string {
    const fileName = file.name;
    const firstDotIndex = fileName.indexOf(".");
    return firstDotIndex !== -1 ? fileName.slice(firstDotIndex + 1) : '';
  }

  public async readExcelAndExportInvertedTemplate(file: File) {
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = await file.arrayBuffer();
    await workbook.xlsx.load(arrayBuffer);

      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

    let tagNumberRowIndex: number | null = null;
    let lastRowIndex = worksheet.rowCount;
    let lastColumnIndex = 0;

    // 1. Tag Data 시작 행 인덱스
    for (let rowIndex = 2; rowIndex <= lastRowIndex; rowIndex++) {
      const cell = worksheet.getCell(`A${rowIndex}`);

      if (!cell.isMerged) {
        tagNumberRowIndex = rowIndex;
        break; // 병합되지 않은 첫 번째 행 찾으면 종료
      }
    }

    // 2. 마지막 행 인덱스
    for (let i = worksheet.rowCount; i > 0; i--) {
      if (worksheet.getRow(i).actualCellCount > 0) {
        lastRowIndex = i;
        break;
      }
    }

    // 3. Tag Number가 있는 행의 마지막 열 찾기
    if (tagNumberRowIndex !== null) {
      const row = worksheet.getRow(tagNumberRowIndex);
      lastColumnIndex = row.cellCount;
    }

    if (tagNumberRowIndex === lastRowIndex) {
      alert("No data found");
      return;
    }

    const invertedData: any[] = [];
    const columnRow = worksheet.getRow(1);

    for (let rowIndex = tagNumberRowIndex; rowIndex <= lastRowIndex; rowIndex++) {
      const row = worksheet.getRow(rowIndex);

      for (let colIndex = 3; colIndex <= lastColumnIndex; colIndex++) {
        const propertyValue = row.getCell(colIndex).value;
        const propertyName = columnRow.getCell(colIndex).value.toString();
        if (propertyValue) {
          invertedData.push({
            "plant code": this.createConfigUID.replace("PR_", ""),
            "tag name": row.getCell(1).value,
            "property name": this.getPropertyDefUIDForSDVByPropertyName(propertyName),
            "property value": propertyValue,
            "property value uom": ""
          });
        }
      }
    }
    this.exportToCSV(invertedData);
  }

  private escapeCSV(value: string): string {
    if (value.includes('"') || value.includes(',')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private exportToCSV(data: any[]) {
    const header = ['plant code', 'tag name', 'property name', 'property value', 'property value uom'];

    const rows = data.map(item =>
      header.map(field => {
        const value = item[field];
        return `"${(value ?? '').toString().replace(/"/g, '""')}"`;
      })
    );

      const csvBlob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvString], { type: 'text/csv; charset=utf-8' });

      const url = window.URL.createObjectURL(csvBlob);
      const a = document.createElement('a');
      a.href = url;
      const formattedDate = new Date().toISOString().split('T')[0].replace(/-/g, '');
      // TODO:
      const classificationName = "todo";
      a.download = `tag_template_${classificationName}_${formattedDate}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    };

    reader.readAsArrayBuffer(file);
  }

  private getPropertyDefUIDForSDVByPropertyName(propertyName: string): string {
    return this.classPropertyList.find(x => x.PROPERTY_DISPLAYNAME === propertyName)?.PROPERTY_UID + "_SDV" || "";
  }
}
