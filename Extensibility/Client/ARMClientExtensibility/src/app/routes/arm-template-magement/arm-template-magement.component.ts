import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, ElementRef, OnInit, ViewChild, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom, of } from "rxjs";
import { SVGIcon, fileCsvIcon, downloadIcon, fileExcelIcon, checkCircleIcon } from "@progress/kendo-svg-icons";
import { TreeItem } from "@progress/kendo-angular-treeview";
import { RowClassArgs } from "@progress/kendo-angular-grid";
import { saveAs } from 'file-saver';
import { DatePipe } from "@angular/common";
import * as ExcelJS from 'exceljs';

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
  @ViewChild('fileInput') fileInput!: ElementRef;
  public fileCsvSVG: SVGIcon = fileCsvIcon;
  public downloadSVG: SVGIcon = downloadIcon;
  public excelSVG: SVGIcon = fileExcelIcon;
  public checkCircleSVG: SVGIcon = checkCircleIcon;

  public createConfigUID: any = "";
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

    this.getConfigs().subscribe(
      (response) => {
        const configList = response["value"];
        const createScopeSelected: any = configList.find(x => x.CreateSelected == true);
        if (createScopeSelected) {
          this.createConfigUID =  createScopeSelected.ConfigUID;
        }
      },
      (error) => {
        console.error('Error:', error);
        this.clientCommunicationService.showLoadingIndicator(false);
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

  public onExportTemplateButtonClick(event: Event): void {
    const selectedButtonText: string = event.toString();

    // Validation
    if (this.selectedKeys.length == 0) {
      alert("Please select a tag classification level 3.");
      return;
    } else {
      if (!this.tagClassificationLevel3List.map(x => x["UID"]).includes(this.selectedKeys[0])) {
        alert("Please select a tag classification level 3.");
        return;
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

  private getUniquePropertyListForClassLevel3(mandatoryOnly: boolean): any[] {
    // 2025-11-17 중복 Header 제거 (PropertyUID가 다르고 Display Name이 같은 케이스 제거)
    return this.selectedClassPropertyList
      .map(item => ({
        PROPERTY_UID: item.PROPERTY_UID,
        PROPERTY_DISPLAYNAME: item.PROPERTY_DISPLAYNAME,
        IS_MANDATORY: item.IS_MANDATORY
      }))
      .filter((value, index, self) => {
        const isMandatoryMatch = mandatoryOnly ? value.IS_MANDATORY === "Y" : true;

        // return index === self.findIndex(t => (
        //   t.PROPERTY_UID === value.PROPERTY_UID &&
        //   t.PROPERTY_DISPLAYNAME === value.PROPERTY_DISPLAYNAME &&
        //   t.IS_MANDATORY === value.IS_MANDATORY
        // )) && isMandatoryMatch;
        // PROPERTY_DISPLAYNAME 기준으로 유니크 처리
        return index === self.findIndex(t =>
          t.PROPERTY_DISPLAYNAME === value.PROPERTY_DISPLAYNAME
        ) && isMandatoryMatch;
    });
  }

  private async createWorkbook(mandatoryOnly: boolean, includeTagData: boolean): Promise<ExcelJS.Workbook> {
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
          // const propertyDisplayNameListForTagType: any[] = this.classPropertyList.filter(x => x["CLASS_NAME"] == newRow["Type"]).map(x => x["PROPERTY_DISPLAYNAME"]);
          for (const propertyObj of uniquePropertyList) {
            // 2025-11-10, 값 바인딩 오류 수정
            // - SPF_operating_voltage의 경우 power cable에서는 Load Voltage, heating cable에서는 Operating Voltage임.
            // - 2개 tag classification에 대해 추출하는 경우, SPF_operating_voltage의에 입력한 값이 두 컬럼에서 중복으로 보임.
            // const find = dataResult.find(x => x["NAME"] === newRow["Tag Number"] && x.PROPERTY_UID === propertyObj.PROPERTY_UID);
            // 2025-11-17 PROPERTY_UID 기준 체크 -> PROPERTY_DISPLAYNAME로 변경
            // const find = dataResult.find(x => x["NAME"] === newRow["Tag Number"] && x.PROPERTY_UID === propertyObj.PROPERTY_UID && propertyDisplayNameListForTagType.includes(propertyObj["PROPERTY_DISPLAYNAME"]));
            const propertyObjUid = this.selectedClassPropertyList.find(x => x.PROPERTY_DISPLAYNAME === propertyObj.PROPERTY_DISPLAYNAME && x.CLASS_NAME === tag["CLASS_NAME"])?.PROPERTY_UID;
            if (propertyObjUid) {
              const find = dataResult.find(x => x["NAME"] === newRow["Tag Number"] && x.PROPERTY_UID === propertyObjUid);
              const value = find? find.PROPERTY_UOM? `${find.PROPERTY_VALUE} ${find.PROPERTY_UOM}` : `${find.PROPERTY_VALUE}` : "";
              newRow[propertyObj.PROPERTY_DISPLAYNAME] = value;
            }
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

    _workbook.xlsx.writeBuffer().then(buffer => {
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = fileName;
      link.click();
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

  public getTagClassificationLevel3List(classification: any): any[] {
    let uids: string[] = [];

    classification.forEach(item => {
      if (item.Level === 3) {
        uids.push(item);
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

  public getCompletenessTagDetails(classList: string[], propertyUIDList: string[]): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/CompletenessDetails`;
    const body = {
      "config": this.createConfigUID,
      "classificationName": classList,
      "propertyUID": propertyUIDList
    }

    return this.httpClient.post<any[]>(url, body);
  }

  public getConfigs(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Configs`;
    return this.httpClient.get(url);
  }

  /* File dialog */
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
      if (supportedFileExtensionList.includes(fileExtension.toLowerCase())) {
        this.readExcelAndExportInvertedTemplate(file);
      } else {
        this.clientCommunicationService.showMessage("Only file in XLSX format is supported.");
      }
    }
  }

  private getFileExtensionFromFile(file: File): string {
    const fileName = file.name;
    const lastDotIndex = fileName.lastIndexOf(".");
    return lastDotIndex !== -1 ? fileName.slice(lastDotIndex + 1) : '';
  }

  public async readExcelAndExportInvertedTemplate(file: File) {
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = await file.arrayBuffer();
    await workbook.xlsx.load(arrayBuffer);

    const worksheet = workbook.worksheets[0]; // 첫 번째 시트 사용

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

    // 2025-11-10, 로직 오류 수정
    // if (tagNumberRowIndex === lastRowIndex) {
    //   alert("No data found");
    //   return;
    // }
    if (tagNumberRowIndex > lastRowIndex) {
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
        // 2025-11-10, property value에서 값은 property value에, UOM은 property value UOM으로 들어가도록 수정
        const findProperty: any = this.classPropertyList.find(x => x.PROPERTY_DISPLAYNAME === propertyName);
        let newValue = propertyValue;
        let newUom: string = "";
        if (findProperty && findProperty["PROPERTY_SCOPEDBY"].toLowerCase().endsWith("uom")) {
          const _result = this.splitValueAndUnit(propertyValue + "");
          newValue = _result.value;
          newUom = _result.unit;
        }
        //
        if (propertyValue) {
          // 2025-11-17. class_name으로 속성 찾도록 수정
          const className = row.getCell(2).value?.toString();
          invertedData.push({
            "plant code": this.createConfigUID.replace("PR_", ""),
            "tag name": row.getCell(1).value,
            "property name": this.getPropertyDefUIDForSDVByPropertyName(className, propertyName),
            "property value": newValue,
            "property value uom": newUom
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

    const csvContent = [
      header.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

    saveAs(blob, 'invertedData.csv');
  }

  private getPropertyDefUIDForSDVByPropertyName(className: string, propertyName: string): string {
    return this.classPropertyList.find(x =>x.CLASS_NAME === className && x.PROPERTY_DISPLAYNAME === propertyName)?.PROPERTY_UID + "_SDV" || "";
  }

  // 2025-11-10
  private splitValueAndUnit(input: string): { value: number | null, unit: string | null } {
    const trimmed = input.trim();

    const match = trimmed.match(/^([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)(.*)$/);

    if (match) {
        const value = parseFloat(match[1]);
        const unit = match[2].trim() || null;
        return { value, unit };
    } else {
        return { value: null, unit: trimmed || null };
    }
  }
}
