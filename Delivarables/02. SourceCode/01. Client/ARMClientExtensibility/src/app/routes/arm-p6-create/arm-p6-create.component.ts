import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, ElementRef, OnInit, ViewChild, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom } from "rxjs";
import { SVGIcon, fileAddIcon } from "@progress/kendo-svg-icons";
import * as XLSX from 'xlsx';
import { process } from "@progress/kendo-data-query";
import { ExcelExportData } from "@progress/kendo-angular-excel-export";

export interface ColumnSetting {
  field: string;
  title: string;
  width: number;
  headerClass?: string;
}

interface Item {
  ID: number;
  LEVEL: number;
  PARENT_TASK_ID?: number | null;
  [key: string]: any;
}

@Component({
  selector: "app-arm-p6-create",
  templateUrl: "arm-p6-create.component.html",
  styleUrls: ["arm-p6-create.component.css"],
  encapsulation: ViewEncapsulation.None
})

export class ARMP6CreateComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;

  // File control
  @ViewChild('fileInput') fileInput!: ElementRef;
  public selectedFile: File;
  public fileHeaders: any[] = [];
  public fileContents: any[] = [];

  // SVG Icons
  public fileAddSVG: SVGIcon = fileAddIcon;

  // Grid
  public gridColumnSettings: ColumnSetting[] = [
    { field: 'CATEGORY', title: 'Category', width: 70, headerClass: 'tag-grid-single-header' },
    { field: 'TAG', title: 'Tags (Name or Consistency Tags or Book No)', width: 150, headerClass: 'tag-grid-single-header' },
    { field: 'CWP_CODE', title: 'CWP Code', width: 150, headerClass: 'tag-grid-single-header' },
    { field: 'ACTIVITY_ID', title: 'Activity ID', width: 250, headerClass: 'tag-grid-single-header' },
    { field: 'ACTIVITY_NAME', title: 'Activity Name', width: 300, headerClass: 'tag-grid-single-header' },
    { field: 'ORIGINAL_DURATION', title: 'Original Duration', width: 100, headerClass: 'tag-grid-single-header' },
    { field: 'BL_PROJECT_EARLY_START', title: 'BL Project Early Start', width: 100, headerClass: 'tag-grid-single-header' },
    { field: 'BL_PROJECT_EARLY_FINISH', title: 'BL Project Early Finish', width: 100, headerClass: 'tag-grid-single-header' },
    { field: 'START', title: 'Start', width: 100, headerClass: 'tag-grid-single-header' },
    { field: 'FINISH', title: 'Finish', width: 100, headerClass: 'tag-grid-single-header' },
    { field: 'TOTAL_FLOAT', title: 'Total Float', width: 100, headerClass: 'tag-grid-single-header' }
  ];

  public gridData: any[] = [];
  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
    this.allData = this.allData.bind(this);
  }

  ngOnInit(): void {
    // get the context information about the object selected in the web client
    // Multiple items are supported.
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
  }

  // Button events
  public onAddFileClicked(): void {
    this.fileInput.nativeElement.click();
  }

  public async onStartLoadingClicked() {
    this.clientCommunicationService.showLoadingIndicator(true);
    const gridDataCalculated = this.calculateParentTaskIdsAndHasChild(this.gridData);

    try {
      const result = await firstValueFrom(this.postActivities(gridDataCalculated));

      this.clientCommunicationService.showMessage("Data has been successfully loaded into system.");
    } catch (error) {
      console.error('Error:', error);
      this.clientCommunicationService.showMessage(`Error occured: ${error.error.error.message}`);
    }
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public calculateParentTaskIdsAndHasChild(data: any[]): any[] {
    const stack: any[] = [];
    const processedData: any[] = []; // parentTaskId가 할당된 최종 데이터

    const parentIdsWithChildren = new Set<number>();

    const dataToProcess = data.map(item => ({ ...item }));

    for (const row of dataToProcess) {
      const currentLevel = row.LEVEL;

      // 1. 현재 row보다 level이 같거나 높은 스택의 아이템들을 pop
      while (stack.length > 0 && stack[stack.length - 1].LEVEL >= currentLevel) {
        stack.pop();
      }

      // 2. parentTaskId 할당
      if (stack.length > 0 && stack[stack.length - 1].LEVEL < currentLevel) {
        row.PARENT_TASK_ID = stack[stack.length - 1].ID;
        parentIdsWithChildren.add(row.PARENT_TASK_ID);
      } else {
        row.PARENT_TASK_ID = null;
      }

      stack.push(row);

      processedData.push(row);
    }
    processedData.forEach(item => {
      item.HASCHILD = parentIdsWithChildren.has(item.ID);
    });

    return processedData;
  }

  // File control
  public async onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];

      // validate extension
      if (!this.isFileExtensionValid(file)) {
        input.value = '';
        return;
      }

      // validate headers
      try {
        await this.readExcelFile(file);
        if (!this.isFileValid(this.fileHeaders)) {
          input.value = '';
          return;
        }
      } catch (error) {
        this.clientCommunicationService.showMessage(error);
        input.value = '';
      }

      // successfully processed
      this.selectedFile = file;
      this.buildGridData();
      this.clientCommunicationService.showMessage(`The file "${this.selectedFile.name}" has been loaded successfully. Click "Start loading" to continue.`);
      input.value = '';
    }
  }

  private readExcelFile(file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e: any) => {
        try {
          const binaryStr: string = e.target.result;
          const workbook: XLSX.WorkBook = XLSX.read(binaryStr, { type: 'binary' });

          const sheetName: string = workbook.SheetNames[0];
          const sheet: XLSX.WorkSheet = workbook.Sheets[sheetName];

          const jsonData = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: '', header: 1, blankrows: false });

          this.fileHeaders = jsonData.slice(0, 1);
          this.fileContents = jsonData.slice(1);
          resolve();
        } catch (error) {
          reject("Error reading the Excel file: " + error.message);
        }
      };

      reader.readAsBinaryString(file);
    });
  }

  private isFileExtensionValid(file: File): boolean {
    const allowedExtensions = ['xlsx'];
    const ext = this.getFileExtension(file);

    const isValid = allowedExtensions.includes(ext.toLowerCase());
    if (!isValid) {
      this.clientCommunicationService.showMessage("Only XLSX files are supported.");
    }

    return isValid;
  }

  private isFileValid(headers: any[]): boolean {
    const definedHeaders = this.gridColumnSettings.map(x => x.title);

    if (!headers || headers.length === 0 || !Array.isArray(headers[0])) return false;

    const firstRow = headers[0];

    if (definedHeaders.length !== firstRow.length) return false;

    for (let i = 0; i < definedHeaders.length; i++) {
      if (definedHeaders[i] !== firstRow[i]) {
        return false;
      }
    }

    return true;
  }

  private buildGridData() {
    this.gridData = [];

    let rowIndex = 0;
    for (const row of this.fileContents) {
      let colIndex = 0;
      const newRow = {};
      for (const col of this.gridColumnSettings.map(x => x.field)) {
        const property = col;
        const value = row[colIndex];

        if (property === "ACTIVITY_ID") {
          const leadingSpacesCount = row[colIndex].length - row[colIndex].trimStart().length;
          newRow["ID"] = rowIndex;
          newRow["LEVEL"] = leadingSpacesCount / 2;
          newRow[property] = value.trimStart();
        }
        else if (property === "ORIGINAL_DURATION" || property === "TOTAL_FLOAT") {
          newRow[property] = Number(value);
        } else {
          newRow[property] = value;
        }
        colIndex++;
      }
      this.gridData.push(newRow);
      rowIndex++;
    }
  }

  private getFileExtension(file: File): string {
    const fileName = file.name;
    const lastDotIndex = fileName.lastIndexOf(".");
    return lastDotIndex !== -1 ? fileName.slice(lastDotIndex + 1) : '';
  }

  public allData(): ExcelExportData {
    const result: ExcelExportData = {
      data: process(this.gridData, {}).data
    };

    return result;
  }

  /* private functions */
  private postActivities(activities: any[]): Observable<any> {
    const url = `${this.settingsService.settings.customApiUrl}/P6ActivityDetails/${this.contextInfoResponse.configs.create}`;

    const httpOptions = {
      headers: new HttpHeaders({
        'Content-Type': 'application/json'
      })
    };

    return this.httpClient.post<any>(url, activities, httpOptions);
  }
}