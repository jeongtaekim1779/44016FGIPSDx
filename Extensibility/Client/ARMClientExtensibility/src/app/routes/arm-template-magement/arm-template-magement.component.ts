import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, of } from "rxjs";
import { SVGIcon, fileCsvIcon, downloadIcon, fileExcelIcon } from "@progress/kendo-svg-icons";
import * as XLSX from 'xlsx';
import { TreeItem } from "@progress/kendo-angular-treeview";
import { RowClassArgs } from "@progress/kendo-angular-grid";
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { DatePipe } from "@angular/common";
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
  public tagClassificationLevel3List: string[] = [];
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

    this.GetClassificationTree().subscribe(
      (response) => {
        this.tagClassification.push(response);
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

  public onButtonClick(event: Event): void {
    // Validation
    if (this.selectedKeys.length == 0) {
      alert("Please select a tag classification level 3.");
    } else {
      if (this.tagClassificationLevel3List.includes(this.selectedKeys[0])) {
        console.log(this.tagClassificationLevel3List.toString());
      } else {
        alert("Please select a tag classification level 3.");
      }
    }

    // Begin logic
    console.log(event);

    if (event.toString() === "Export mandatory properties only") {
      this.downloadTemplateMandatoryProperty();
    } else {
      // this.downloadTemplateAllProperty();
    }
  }

  private downloadTemplateMandatoryProperty() {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Template');

    workbook.xlsx.writeBuffer().then((buffer: any) => {
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      const datePipe = new DatePipe('en-US');
      const formattedDate = datePipe.transform(new Date(), 'yyyyMMdd-HHmmss');

      const classificationObject = this.tagClassificationLevel3List.find(item => item["UID"] === this.selectedKeys);
      const classificationName = classificationObject? classificationObject["Name"] : "N/A";
      saveAs(blob, `Tag_Template_${classificationName}_${formattedDate}.xlsx`);
    });
  }

  // private downloadTemplateAllProperty() {
  //   const workbook = new ExcelJS.Workbook();
  //   const worksheet = workbook.addWorksheet('Template');

  //   workbook.xlsx.writeBuffer().then((buffer: any) => {
  //     const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  //     saveAs(blob, `Tag_Template_${this.selectedKeys}.xlsx`);
  //   });
  // }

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

  public onSelectionChange(event: TreeItem): void {
    this.clientCommunicationService.showLoadingIndicator(true);
    this.selectedClassPropertyList = [];
    let _selectedClassPropertyList = [];

    const expandedClassList: any[] = this.getExpandedItems(event.dataItem);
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
    this.clientCommunicationService.showLoadingIndicator(false);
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

  public convertToCSV() {
    const file = this.files[0];
    const reader = new FileReader();

    reader.onload = (e: ProgressEvent<FileReader>) => {
      const data = new Uint8Array(e.target.result as ArrayBuffer);
      const workbook = XLSX.read(data, { type: 'array' });

      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      const csvString = XLSX.utils.sheet_to_csv(worksheet);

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
}
