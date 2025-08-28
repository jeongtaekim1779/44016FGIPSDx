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
import { process } from "@progress/kendo-data-query";
import { ExcelExportData } from "@progress/kendo-angular-excel-export";

interface createRelUIDList {
  reldef: string,
  viObjectOBID: string,
  tagOBIDList: string[]
};

interface relDefCreationList {
  reldef: string,
  viObjectClassDefName: string,
  tagPropertyUID: string,
  viObjectPropertyNameForTagValue: string
}

interface nestedDef {
  viObjectPropertyNameForTagValue: string;
  viObjectPropertyNameForTagValueNew: string;
  excelValue: string;
  tagPropertyUID: string;
}

interface viReportSettings {
  propertyName: string;
  tagPropertyName: string;
}

interface selectedFile {
  gridColumns: any[],
  fileName: string;
  objectName: string;
  classDefName: string;
  namePropertyDef: string;
  allowUpdate: boolean;
  relDefCreationList: relDefCreationList[],
  nestedPropertyList: nestedDef[],
  viReportSettings: viReportSettings[]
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
  private configList: any[]= [];
  public currentCreateConfigUID: string = "";

  @ViewChild('fileInput') fileInput!: ElementRef;
  gridData: any[] = [];
  public supportedFileExtensionList: string[] = ["xlsx"];
  public selectedFile: selectedFile = {
    gridColumns: [],
    fileName: "",
    objectName: "",
    classDefName: "",
    namePropertyDef: "",
    allowUpdate: true,
    relDefCreationList: [],
    nestedPropertyList: [],
    viReportSettings: []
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
    this.allData = this.allData.bind(this);
  }

  ngOnInit(): void {
    this.clientCommunicationService.getContextInformation().subscribe(
      (contextInfo: IContextInfo) => {
        this.contextInfoResponse = contextInfo;
        this.contextInfo = JSON.stringify(contextInfo, undefined, "  ");
        this.init();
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

  public async init() {
    this.clientCommunicationService.showLoadingIndicator(true);
    this.loadColumnSetsAndColumItems();
    // get configs
    try {
      const result = await firstValueFrom(this.getConfigs());
      if (result && result["value"]) {
        this.configList = result["value"];
        this.setCurrentConfigAndParentConfig();
      }
    } catch (error) {
      console.error('Error:', error);
    }

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  public setCurrentConfigAndParentConfig(): void {
    const createScopeSelected: any = this.configList.find(x => x.CreateSelected == true);

    if (createScopeSelected) {
      this.currentCreateConfigUID =  createScopeSelected.ConfigUID;
    }
  }

  public loadColumnSetsAndColumItems(): void {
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
                  jsonColumnItems = jsonColumnItems.filter(x => x.Name != "CreationDate" && x.Name != "Name")
                  const nameIndex = jsonColumnItems.findIndex(item => item?.UID === "CI_Name");

                  if (nameIndex !== -1) {
                    jsonColumnItems.splice(nameIndex, 1);
                  }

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
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/ColumnSets?$filter=Name eq '${columnSetName}'&$top=1000`;
    return this.httpClient.get(url);
  }

  public getSPFColumnSetColumnItem12(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${columnSetOBID}')/SPFColumnSetColumnItem_12?$top=1000&$orderby=OrderValue`;
    return this.httpClient.get(url);
  }

  public importTemplate(): void {
    this.fileInput.nativeElement.click();
  }

  public isTemplateValid(headers: any): Boolean {
    let isValid: boolean = false;
    const validHeadersList: any[] = this.viObjectDefs.map(x => x.columnItems.map(y => y["CI_Description"]));
    headers = headers.filter(item => item !== "");
    console.log(headers);
    console.log(validHeadersList);
    // let index = validHeadersList.findIndex(innerArray =>
    //   innerArray.length === headers.length &&
    //   innerArray.every((value, index) => value === headers[index])
    // );
    let index = validHeadersList.findIndex(innerArray =>
      innerArray.length === headers.length &&
      [...innerArray].sort().every((value, i) => value === [...headers].sort()[i])
    );

    isValid = index !== -1? true: false;

    if (isValid) {
      this.selectedFile.gridColumns = this.viObjectDefs[index]["columnItems"];
      this.selectedFile.objectName = this.viObjectDefs[index]["objectName"];
      this.selectedFile.allowUpdate = this.viObjectDefs[index]["allowUpdate"];
      this.selectedFile.classDefName = this.viObjectDefs[index]["classDefName"];
      this.selectedFile.namePropertyDef = this.viObjectDefs[index]["namePropertyDef"];
      this.selectedFile.relDefCreationList = this.viObjectDefs[index]["relDefCreationList"];
      this.selectedFile.nestedPropertyList = this.viObjectDefs[index]["nestedPropertyList"];
      this.selectedFile.viReportSettings = this.viObjectDefs[index]["viReportSettings"];
    }

    return isValid;
  }

  public onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      const fileExtension = this.getFileExtension(file);
      input.value = '';
      if (this.supportedFileExtensionList.includes(fileExtension.toLowerCase())) {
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
    }

    this.isLoadingStopped = !this.isLoadingStopped;
    if (!this.isLoadingStopped) {
      this.progressBarStatusMessage = "Paused";
      return;
    } else {
      this.progressBarStatusMessage = "Loading data...";
    }

    const relDefCreationList = this.selectedFile.relDefCreationList;
    const nestedPropertyList = this.selectedFile.nestedPropertyList;
    const viReportSettings = this.selectedFile.viReportSettings;
    const allowUpdate = this.selectedFile.allowUpdate;

    // 0. Get Existing VI Report Object
    let existingVIReportList: any = [];
    if (allowUpdate) {
      try {
        const result = await firstValueFrom(this.getVIReportObject(this.selectedFile.classDefName));

        if (result) {
          existingVIReportList = [...existingVIReportList, ...result];
        }
      } catch (error) {}
    }

    // 0. Get Existing Rel-Target VI Report Object
    let existingTargetVIReportList: any = [];
    if (relDefCreationList.length > 0 && (this.selectedFile.classDefName !== relDefCreationList[0]["viObjectClassDefName"])) {
      try {
        const result = await firstValueFrom(this.getVIReportObject(relDefCreationList[0]["viObjectClassDefName"]));

        if (result) {
          existingTargetVIReportList = [...existingTargetVIReportList, ...result];
        }
      } catch (error) {}
    }

    // 0. Get Tag List
    let foundTagList: any = [];
    if (relDefCreationList && relDefCreationList.length > 0) {
      if (nestedPropertyList && nestedPropertyList.length > 0) {
        for (const nestedProperty of nestedPropertyList) {
          const result = await firstValueFrom(this.getVIReportObject("FDWTAG", nestedProperty["tagPropertyUID"]));
          if (result) {
            foundTagList = [...foundTagList, ...result];
          }
        }
      } else {
        try {
          const result = await firstValueFrom(this.getVIReportObject("FDWTAG", relDefCreationList[0]["tagPropertyUID"]));
          if (result) {
            foundTagList = [...foundTagList, ...result];
          }
        } catch (error) {}
      }
    }

    for (let i: number = this.progressBarCurrentValue; i < this.progressBarMaxValue; i++ ) {
      let gridRow: any = this.gridData[i];

      if (!this.isLoadingStopped) return;

      let viObjectOBID: string = "";
      const findExistingVIReport: any = existingVIReportList.find(x => x.OBJNAME === gridRow[this.selectedFile.namePropertyDef]);

      // 1. Create VI Object
      // Update when VI Report Object already exists
      if (findExistingVIReport) {
        viObjectOBID = findExistingVIReport["OBID"];
        try {
          const result = await firstValueFrom(this.updateVIReportObject(viObjectOBID, gridRow));
          gridRow["columnResultCreated"] = "Success";
        } catch (error) {
          gridRow["columnResultCreated"] = "Failed";
          gridRow["columnResultMessage"] = `Update Failed: ${error.error.error.message}`;
          this.progressBarCurrentValue++;
          continue;
        }
      } else {
        try {
          const result = await firstValueFrom(this.createVIReportObject(gridRow));
          gridRow["columnResultCreated"] = "Success";
          viObjectOBID = result["OBID"];
        } catch (error) {
          gridRow["columnResultCreated"] = "Failed";
          gridRow["columnResultMessage"] = `Creation Failed: ${error.error.error.message}`;
          this.progressBarCurrentValue++;
          continue;
        }
      }

      // skip rel creation if relDefCreationList is not defined
      if (relDefCreationList.length === 0) {
        gridRow["columnResultRelCreated"] = "Skipped";
        this.progressBarCurrentValue++;
        continue;
      } else {
        gridRow["columnResultRelCreated"] = "Processing...";
      }

      // 2. Create Relationships
      let createRelOBIDList: string[] = [];
      let targetVIObject: any = {};
      let targetVIObjectOBID: string = "";

      if (foundTagList.length > 0 && relDefCreationList && relDefCreationList.length > 0) {
        // 2-1. Set-up tag OBID to relate
        let tagPropertyUID = relDefCreationList[0].tagPropertyUID;
        let viObjectPropertyNameForTagValue = relDefCreationList[0].viObjectPropertyNameForTagValue;
        let tagPropertyValue = gridRow[viObjectPropertyNameForTagValue];

        if (nestedPropertyList.length > 0 && tagPropertyUID === "") {
          const idx = nestedPropertyList.findIndex(element => element.viObjectPropertyNameForTagValue == viObjectPropertyNameForTagValue);
          if (idx > -1) {
            const idx2 = nestedPropertyList.findIndex(element2 => element2.excelValue == tagPropertyValue);
            if (idx2 > -1) {
              tagPropertyUID = nestedPropertyList[idx2].tagPropertyUID;
              tagPropertyValue = gridRow[nestedPropertyList[idx2].viObjectPropertyNameForTagValueNew];
            }
          }
        }

        const filtered = foundTagList.filter(x => x.PROPERTYDEFUID === tagPropertyUID && x.STRVALUE === tagPropertyValue).map(x => x["OBID"]);
        createRelOBIDList = [...createRelOBIDList, ...filtered];

        // 2-2. Set-up target VI Report object to relate
        if (this.selectedFile.classDefName === relDefCreationList[0]["viObjectClassDefName"]) {
          targetVIObjectOBID = viObjectOBID;
        } else {
          const findExistingTargetVIReport: any = existingTargetVIReportList.find(x => x.OBJNAME === gridRow[this.selectedFile.namePropertyDef]);

          if (findExistingTargetVIReport) {
            targetVIObjectOBID = findExistingTargetVIReport["OBID"];
            targetVIObject = findExistingTargetVIReport;
          }
        }
      }

      if (createRelOBIDList.length > 0 && targetVIObjectOBID) {
        let successRelReatedCount = 0;
        // 2-3. Create Relationships
        try {
          const result = await firstValueFrom(this.createVIReportObjectTagRelBulk(relDefCreationList[0].reldef, targetVIObjectOBID, createRelOBIDList));
          successRelReatedCount = successRelReatedCount + createRelOBIDList.length;
        } catch (error) { }

        // 3. Update Tag Property for VI Report
        // if (viReportSettings.length > 0) {
        //   const viReportPropertyName: string = this.selectedFile.viReportSettings[0].tagPropertyName;
        //   let viReportPropertyValue: string = gridRow[this.selectedFile.viReportSettings[0].propertyName];
        //   // for nested
        //   if (!viReportPropertyValue) viReportPropertyValue = targetVIObject[this.selectedFile.viReportSettings[0].propertyName];

        //   try {
        //     const BATCH_SIZE = 1000;
        //     const totalOBIDs = createRelOBIDList;
        //     const numBatches = Math.ceil(totalOBIDs.length / BATCH_SIZE);
        //     for (let i = 0; i < numBatches; i++) {
        //       const startIndex = i * BATCH_SIZE;
        //       const endIndex = Math.min(startIndex + BATCH_SIZE, totalOBIDs.length);
        //       const currentBatchOBIDs = totalOBIDs.slice(startIndex, endIndex);
        //       const resultTag = await firstValueFrom(this.updateTagPropertyByBatch(currentBatchOBIDs, viReportPropertyName, viReportPropertyValue));
        //     }
        //   } catch (error) {
        //     console.error(error);
        //   }
        // }

        gridRow["columnResultRelCreated"] = "Success"
        gridRow["columnResultMessage"] = `${successRelReatedCount} tag relations created`;
      } else {
        gridRow["columnResultRelCreated"] = "Skipped"
        gridRow["columnResultMessage"] = `VI Object or Tag not found to relate`;
      }

      this.progressBarCurrentValue++;
    }

    this.progressBarStatusMessage = "Loading completed";
  }

  public createVIReportObject(object: any): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects`;

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json,application/vnd.intergraph.data+json',
      "SPFConfigUID": this.currentCreateConfigUID
    });

    const body = this.buildCreationBodyJsonObject(object);

    return this.httpClient.post(url, body, { headers });
  }

  public updateVIReportObject(objectOBID: any, object: any): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${objectOBID}')`;

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json,application/vnd.intergraph.data+json',
      "SPFConfigUID": this.currentCreateConfigUID
    });

    const body = this.buildUpdateBodyJsonObject(object);

    return this.httpClient.patch(url, body, { headers });
  }

  public updateTagProperty(objectOBID: string, propertyName: string, propertyValue: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${objectOBID}')`;

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json,application/vnd.intergraph.data+json',
      "SPFConfigUID": this.currentCreateConfigUID
    });

    const body = {
      [propertyName]: propertyValue
    };

    return this.httpClient.patch(url, body, { headers });
  }

  public updateTagPropertyByBatch(objectOBIDs: string[], propertyName: string, propertyValue: string): Observable<any> {
    // Prepare Batch Operation
    let batchId = window.crypto.randomUUID();
    let changesetId = window.crypto.randomUUID();
    let generatedString = `--batch_${batchId}\n`
    generatedString += `Content-Type: multipart/mixed; boundary=changeset_${changesetId}\n`
    generatedString += `Content-Transfer-Encoding: binary\n\n`;

    let contentId = 0;
    for (const objectOBID of objectOBIDs) {
      generatedString += `--changeset_${changesetId}\n`;
      generatedString += `Content-Type: application/http\n`;
      generatedString += `Content-Transfer-Encoding: binary\n`;
      generatedString += `Content-ID: ${contentId}\n\n`;

      generatedString += `PATCH ${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${objectOBID}') HTTP/1.1\n`;
      generatedString += `Accept: application/vnd.intergraph.data+json\n`;
      generatedString += `SPFConfigUID: ${this.currentCreateConfigUID}\n\n`;
      generatedString += `{"${propertyName}":"${propertyValue}"}\n`;

      generatedString += `\n\n`;

      contentId = contentId + 1;
    }

    // Send Batch Operation
    const url = `${this.settingsService.settings.serverUrl}/v2/$batch`;
    const headers = new HttpHeaders({
      'Content-Type': `multipart/mixed;boundary=batch_${batchId}`
    });

    return this.httpClient.post(url, generatedString, { headers: headers, observe: 'response', responseType: 'text' });
  }

  public getObject(objInterface: string, property: string, value: string, skip: number): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$skip=${skip}&$top=1000&$count=true&$filter=Interfaces eq '${objInterface}' and ${property} eq '${value}'`;
    const headers = new HttpHeaders({
      "spfconfiguid": this.currentCreateConfigUID,
      'Accept': 'application/json,application/vnd.intergraph.data+json'
    });

    return this.httpClient.get(url, { headers });
  }

  public getObjects(objInterface: string, property: string, values: string[], skip: number): Observable<any> {
    const filterValues = values.map(value => `${property} eq '${value}'`).join(" or ");
    const filterQuery = `Interfaces eq '${objInterface}' and (${filterValues})`;
    const encodedFilter = encodeURIComponent(filterQuery);

    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$skip=${skip}&$top=1000&$count=true&$filter=${encodedFilter}`;
    const headers = new HttpHeaders({
      "spfconfiguid": this.currentCreateConfigUID
    });

    return this.httpClient.get(url, { headers });
  }

  public createVIReportObjectTagRel(reldef: string, viObjectOBID: string, tagOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${viObjectOBID}')/${reldef}_12/$ref`;

    const headers = new HttpHeaders({
      'Accept': 'application/vnd.intergraph.data+json',
      "Spfcreateconfiguid": this.currentCreateConfigUID,
      "Spfqueryconfiguid": this.currentCreateConfigUID
    });

    const body = {
      "@odata.id": `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`
    };

    return this.httpClient.post(url, body, { headers });
  }

  public createVIReportObjectTagRelBulk(reldef: string, viObjectOBID: string, tagOBIDList: string[]): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${viObjectOBID}')`;

    const headers = new HttpHeaders({
      'Accept': 'application/vnd.intergraph.data+json',
      "SPFConfigUID": this.currentCreateConfigUID
    });

    let tagOBIDUrlList: string[] = [];
    for (const tagOBID of tagOBIDList) {
      tagOBIDUrlList.push(`${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`);
    }

    const body = {
      [`${reldef}_12@odata.bind`]: tagOBIDUrlList
    };

    return this.httpClient.patch(url, body, { headers });
  }


  public buildCreationBodyJsonObject(jsonObject: any): any {
    const newJsonObject: { [key: string]: any } = {};

    newJsonObject["Class"] = this.selectedFile.classDefName;
    newJsonObject["Name"] = jsonObject[this.selectedFile.namePropertyDef];
    for (const key in jsonObject) {
      const value = jsonObject[key];
      newJsonObject[key] = value;
    }

    return newJsonObject;
  }

  public buildUpdateBodyJsonObject(jsonObject: any): any {
    const newJsonObject: { [key: string]: any } = {};

    for (const key in jsonObject) {
      const value = jsonObject[key];
      newJsonObject[key] = value;
    }

    return newJsonObject;
  }

  public exportToExcel(grid: GridComponent): void {
    grid.saveAsExcel();
  }

  reset() {
    const currentUrl = this.router.url;
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigateByUrl(currentUrl);
    });
  }

  private getFileExtension(file: File): string {
    const fileName = file.name;
    const lastDotIndex = fileName.lastIndexOf(".");
    return lastDotIndex !== -1 ? fileName.slice(lastDotIndex + 1) : '';
  }

  public getConfigs(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Configs`;
    return this.httpClient.get(url);
  }

  public allData(): ExcelExportData {
    const result: ExcelExportData = {
      data: process(this.gridData, {}).data
    };

    return result;
  }

  private getVIReportObject(classDefUid: string, propertyDefUid?: string): Observable<any> {
    let url = `${this.settingsService.settings.customApiUrl}/VIReportObject/${classDefUid}`;

    if (propertyDefUid) {
      url = url + `/${propertyDefUid}`;
    }

    const httpOptions = {
      headers: new HttpHeaders({
        'Accept': 'application/json',
        "spfconfiguid": this.currentCreateConfigUID
      })
    };

    return this.httpClient.get<any>(url, httpOptions);
  }

}
