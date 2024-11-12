import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, ElementRef, OnInit, ViewChild } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom, of } from "rxjs";
import { GridComponent } from "@progress/kendo-angular-grid";
import { SVGIcon, uploadIcon, downloadIcon, playIcon, stopIcon, arrowRotateCcwIcon } from "@progress/kendo-svg-icons";
import * as XLSX from 'xlsx';
import { Router } from '@angular/router';
import { RowClassArgs } from "@progress/kendo-angular-grid";

interface selectedFile {
  fileName: string;
  objectName: string;
  classDefName: string;
  namePropertyDef: string;
  gridColumns: any[],
  tagRelDef: {
    relClassDefs: string[],
    propertyDefs: string[]
  }
}

@Component({
  selector: "app-arm-load-object",
  templateUrl: "arm-load-object.component.html",
  styleUrls: ["arm-load-object.component.css"]
})
export class ARMLoadObjectComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;

  /* added */
  @ViewChild('fileInput') fileInput!: ElementRef;
  gridData: any[] = [];
  public supportedFileExtensionList: string[] = ["xlsx"];
  public selectedFile: selectedFile = {
    fileName: "",
    objectName: "",
    classDefName: "",
    namePropertyDef: "",
    gridColumns: [],
    tagRelDef: {
      relClassDefs: [],
      propertyDefs: []
    }
  };

  public isImportTemplateButtonDisabled: boolean = false;

  public isProgressbarHidden: boolean = true;
  public isLoadingStopped: boolean = false;
  public progressBarStatusMessage: String = "";
  public progressBarMinValue: number = 0;
  public progressBarMaxValue: number = 0;
  public progressBarCurrentValue: number = 0;

  public uploadSVG: SVGIcon = uploadIcon;
  public downloadSVG: SVGIcon = downloadIcon;
  public playSVG: SVGIcon = playIcon;
  public stopSVG: SVGIcon = stopIcon;
  public arrowRotateCcwIconSVG: SVGIcon = arrowRotateCcwIcon;

  public viObjectDefs: any[] = [];

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient,
    private router: Router
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
    this.viObjectDefs = this.settingsService.settings.viObjectDefs;
    this.getPropertiesForVIObject();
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
  }

  public getPropertiesForVIObject(): void {
    // this.clientCommunicationService.showLoadingIndicator(true);
    this.viObjectDefs.forEach(element => {
      const columnSetName: string = element["columnSetName"];
      this.getColumnSet(columnSetName).subscribe(
        (response) => {
          if (response || response["value"] || response["value"][0]) {
            const columnSetOBID: string = response["value"][0]["Id"].toString();
            this.getSPFColumnSetColumnItem12(columnSetOBID).subscribe(
              (response) => {
                if (response || response["value"] || response["value"][0]) {
                  // Remove CI_Name
                  let jsonColumnItems: any[] = response["value"];
                  const nameIndex = jsonColumnItems.findIndex(item => item => item?.UID === "CI_Name");

                  if (nameIndex !== -1) {
                    jsonColumnItems.splice(nameIndex, 1);
                  }

                  // element["columnItems"] = response["value"];
                  element["columnItems"] = jsonColumnItems;
              }
            },
            (error) => {
              console.error('Error:', error);
              this.clientCommunicationService.showMessage(`Cannot find interfaceDef exposes_12 : ${columnSetOBID}.`);
            }
            );
          }
        },
        (error) => {
          console.error('Error:', error);
          this.clientCommunicationService.showMessage(`Cannot find interfaceDef : ${columnSetName}.`);
        }
      );
    });
  }

  public getColumnSet(columnSetName: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/ColumnSets?$filter=Name eq '${columnSetName}'`;
    return this.httpClient.get(url);
  }

  public getSPFColumnSetColumnItem12(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${columnSetOBID}')/SPFColumnSetColumnItem_12?filter=$top=100&$orderby=OrderValue`;
    return this.httpClient.get(url);
  }

  public importTemplate(): void {
    this.fileInput.nativeElement.click();
  }

  public isTemplateValid(headers: any): Boolean {
    let isValid: boolean = false;
    const validHeadersList: any[] = this.viObjectDefs.map(x => x.columnItems.map(y => y["CI_Description"]))

    let index = validHeadersList.findIndex(innerArray =>
      innerArray.length === headers.length &&
      innerArray.every((value, index) => value === headers[index])
    );

    isValid = index !== -1? true: false;

    if (isValid) {
      this.selectedFile.classDefName = this.viObjectDefs[index]["classDefName"];
      this.selectedFile.objectName = this.viObjectDefs[index]["objectName"];
      this.selectedFile.tagRelDef = this.viObjectDefs[index]["tagRelDef"];
      this.selectedFile.namePropertyDef = this.viObjectDefs[index]["namePropertyDef"];
      this.selectedFile.gridColumns = this.viObjectDefs[index]["columnItems"];
    }

    return isValid;
  }

  public onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      const fileExtension = this.getFileExtension(file);

      if (this.supportedFileExtensionList.includes(fileExtension)) {
        this.readExcelFile(file);
      } else {
        this.clientCommunicationService.showMessage("Only file in XLSX format is supported.");
      }

    }
  }

  public readExcelFile(file: File) {
    try {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const binaryStr: string = e.target.result;
        const workbook: XLSX.WorkBook = XLSX.read(binaryStr, { type: 'binary' });

        const sheetName: string = workbook.SheetNames[0];
        const sheet: XLSX.WorkSheet = workbook.Sheets[sheetName];

        const jsonData = XLSX.utils.sheet_to_json(sheet, {
          raw: false,
          dateNF:'yyyy-mm-dd',
          defval: '',
          header: 1,
          blankrows: false
        });

        if (this.isTemplateValid(jsonData[0])) {
          this.selectedFile.fileName = file.name;
          this.isProgressbarHidden = true;
          this.progressBarMaxValue = 0;
          this.progressBarCurrentValue = 0;
          this.progressBarStatusMessage = "";
          this.isImportTemplateButtonDisabled = true;
        } else {
          this.clientCommunicationService.showMessage(`Template is not valid.`);
          return;
        }

        if (jsonData.length > 0) {
          const headers = jsonData[0];
          const rows = jsonData.slice(1);

          if (Array.isArray(headers)) {
            this.gridData = rows.map((row: any) => {
              const rowData: any = {};

              headers.forEach((header: any, index: number) => {
                const result = this.selectedFile.gridColumns.find(item => item.CI_Description === header);
                const ciNameValue = result ? result.CI_Name : null;
                rowData[ciNameValue] = row[index];
              });
              return rowData;
            });

            this.clientCommunicationService.showMessage(`${this.gridData.length} row(s) were imported successfully from ${file.name}.`);
            this.isProgressbarHidden = false;
            this.progressBarMaxValue = this.gridData.length;
            this.progressBarStatusMessage = `Ready to load`;
          } else {
            console.error('Header is not an array:', headers);
          }
        }
      };
      reader.readAsBinaryString(file);
    } catch (error) {
      this.clientCommunicationService.showMessage(`File is not valid, ${error.message}`);
    }
  }

  public async onLoad(): Promise<void> {
    if (this.selectedFile.fileName.length === 0) {
      this.clientCommunicationService.showMessage(`Template file was not imported.`);
      return;
    } else {
      this.isLoadingStopped = !this.isLoadingStopped;
      this.progressBarStatusMessage = "Loading data...";
    }

    for (let i: number = this.progressBarCurrentValue; i < this.progressBarMaxValue; i++ ) {
      if (!this.isLoadingStopped) return;

      let isAllSuccessful: boolean = false;
      let createdVIReportObjectOBID: string = "";
      let targetTagObjectOBID: string = "";
      // 1. create object
      try {
        const result = await firstValueFrom(this.createVIReportObject(this.gridData[i]));
        this.gridData[i]["columnResultCreated"] = "Success";
        isAllSuccessful = true;
        createdVIReportObjectOBID = result["OBID"];
      } catch (error) {
        this.gridData[i]["columnResultCreated"] = "Failed";
        this.gridData[i]["columnResultMessage"] = error.error.error.message;
        isAllSuccessful = false;
      }

      // 2. create tag rel
      if (isAllSuccessful && this.selectedFile.tagRelDef.relClassDefs.length > 0) {
        // 2.1. get tag object
        try {
          const result = await firstValueFrom(this.getTagObject(this.gridData[i][this.selectedFile.namePropertyDef]));

          if (result["value"] && result["value"][0] && result["value"][0]["OBID"]) {
            targetTagObjectOBID = result["value"][0]["OBID"];
          } else {
            isAllSuccessful = false;
            this.gridData[i]["columnResultRelCreated"] = "Failed";
            this.gridData[i]["columnResultMessage"] = "Cannot find the target tag object";
          }
        } catch (error) {
          this.gridData[i]["columnResultRelCreated"] = "Failed";
          this.gridData[i]["columnResultMessage"] = error.error.error.message;
          isAllSuccessful = false;
        }

        // 2.2. create tag rel if tag object exists
        if (isAllSuccessful && targetTagObjectOBID.length > 0) {
          try {
            const result = await firstValueFrom(this.createVIReportObjectTagRel(createdVIReportObjectOBID, targetTagObjectOBID));
            this.gridData[i]["columnResultRelCreated"] = "Success";
          } catch (error) {
            this.gridData[i]["columnResultRelCreated"] = "Failed";
            this.gridData[i]["columnResultMessage"] = error.error.error.message;
            isAllSuccessful = false;
          }
        }
      } else {
        this.gridData[i]["columnResultRelCreated"] = "Skipped";
      }

      // update columnResult to set row color
      if (isAllSuccessful) {
        this.gridData[i]["columnResult"] = "Success";
      } else {
        this.gridData[i]["columnResult"] = "Failed";
      }

      this.progressBarCurrentValue++;
    }

    this.progressBarStatusMessage = "Loading completed!";
  }

  public createVIReportObject(object: any): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects`;

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json,application/vnd.intergraph.data+json'
    });

    const body = this.buildBodyJsonObject(object);

    return this.httpClient.post(url, body, { headers });
  }

  public getTagObject(tagName: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IFDWTag' and Name eq '${tagName}'`;

    return this.httpClient.get(url);
  }

  public createVIReportObjectTagRel(viReportObjectOBID: string, tagOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${viReportObjectOBID}')/ARMVIReportObjectFDWTag_12/$ref`;

    const headers = new HttpHeaders({
      'Accept': 'application/vnd.intergraph.data+json'
    });

    const body = {
      "@odata.id": `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`
    };

    return this.httpClient.post(url, body, { headers });
  }

  public buildBodyJsonObject(jsonObject: any): any {
    const newJsonObject: { [key: string]: any } = {};

    newJsonObject["Class"] = this.selectedFile.classDefName;
    newJsonObject["Name"] = jsonObject[this.selectedFile.namePropertyDef];
    for (const key in jsonObject) {
      const value = jsonObject[key];
      newJsonObject[key] = value;
    }

    return newJsonObject;
  }

  // public rowCallback = (context: RowClassArgs) => {
  //   if (context.dataItem.columnResultCreated) {
  //     if (context.dataItem.columnResultCreated === "Success") {
  //       return { success: true };
  //     } else if (context.dataItem.columnResultCreated === "Failed") {
  //       return { error: true };
  //     }
  //   }

  //   if (context.dataItem.columnResultRelCreated) {
  //     if (context.dataItem.columnResultRelCreated === "Success") {
  //       return { success2: true };
  //     } else if (context.dataItem.columnResultRelCreated === "Failed") {
  //       return { error2: true };
  //     }
  //   }

  //   return null;
  // };

  public exportToExcel(grid: GridComponent): void {
    grid.saveAsExcel();
  }

  reset() {
    const currentUrl = this.router.url; // 현재 URL 가져오기
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigateByUrl(currentUrl); // 현재 URL로 다시 이동
    });
  }

  private getFileExtension(file: File): string {
    const fileName = file.name;
    const firstDotIndex = fileName.indexOf(".");
    return firstDotIndex !== -1 ? fileName.slice(firstDotIndex + 1) : '';
  }
}
