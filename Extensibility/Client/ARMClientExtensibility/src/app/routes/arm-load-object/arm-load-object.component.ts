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

    const relDefCreationList = this.selectedFile.relDefCreationList;
    const nestedPropertyList = this.selectedFile.nestedPropertyList;
    const viReportSettings = this.selectedFile.viReportSettings;
    const allowUpdate = this.selectedFile.allowUpdate;

    let existingTagObjectChunkList: any = [];
    for (let i: number = this.progressBarCurrentValue; i < this.progressBarMaxValue; i++ ) {
      if (!this.isLoadingStopped) return;

      let gridRow: any = this.gridData[i];

      // 0. get object list for every 100 rows (chunk size: 100)
      if (allowUpdate && (i % 100 === 0)) {
        const start = i;
        const end = Math.min(i + 99, this.progressBarMaxValue - 1);
        const objectNamesInRange: string[] = this.gridData.slice(start, end + 1).map(item => item[this.selectedFile.namePropertyDef]);

        try {
          const result = await firstValueFrom(this.getObjects(`I${this.selectedFile.classDefName}`, this.selectedFile.namePropertyDef, objectNamesInRange, 0));
          if (result["value"] && result["value"][0] && result["value"][0]["OBID"]) {
            existingTagObjectChunkList = result["value"];
          }
        } catch (error) {}
      }

      let viObject: any;
      let viObjectOBID: string = "";
      const findExistingTagObject: any = existingTagObjectChunkList.find(x => x.Name === gridRow[this.selectedFile.namePropertyDef]);

      // 1. Create object
      // Update when VI Report Object already exists
      if (findExistingTagObject) {
        viObject = findExistingTagObject["OBID"];
        viObjectOBID = findExistingTagObject["OBID"];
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

        // skip rel creation if relDefCreationList is not defined
        if (relDefCreationList.length === 0) {
          gridRow["columnResultRelCreated"] = "Skipped";
          this.progressBarCurrentValue++;
          continue;
        } else {
          gridRow["columnResultRelCreated"] = "Processing...";
        }
      }

      // 2. create rels
      let createRelUIDList: createRelUIDList[] = [];
      let _viObject: any;
      for (let relDefIdx = 0; relDefIdx < relDefCreationList.length; relDefIdx++) {
        let _viObjectOBID: string = "";
        let _tagOBIDList: string[] = [];

        const viObjectClassDefName: string = relDefCreationList[relDefIdx].viObjectClassDefName;
        const viObjectNamePropertyValue: string = gridRow[this.selectedFile.namePropertyDef];

        // 1. set vi object OBID
        if (this.selectedFile.classDefName == viObjectClassDefName) {
          _viObject = viObject;
          _viObjectOBID = viObjectOBID;
        } else {
          try {
            const viObjectInterfaceName: string = `I${viObjectClassDefName}`;

            const result = await firstValueFrom(this.getObject(viObjectInterfaceName, "Name", viObjectNamePropertyValue, 0));
            if (result["value"] && result["value"][0] && result["value"][0]["OBID"]) {
              _viObject = result["value"][0];
              _viObjectOBID = result["value"][0]["OBID"];
            } else {
              continue;
            }
          } catch (error) {}
        }

        // 2. set tag OBID list
        try {
          let tagPropertyUID = relDefCreationList[relDefIdx].tagPropertyUID;
          let viObjectPropertyNameForTagValue = relDefCreationList[relDefIdx].viObjectPropertyNameForTagValue;
          let tagPropertyValue = gridRow[viObjectPropertyNameForTagValue];

          // update objectSearchProperty by nestedDef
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

          if (tagPropertyValue || tagPropertyValue != "") {
            const result = await firstValueFrom(this.getObject("IFDWTag", tagPropertyUID, tagPropertyValue, 0));

            if (result["@odata.count"] > 0) {
              _tagOBIDList = result["value"].map(x => x["OBID"]);

              if (result["@odata.count"] > 1000) {
                const apiCallCount: number = Math.ceil((result["@odata.count"] - 1000) / 1000)
                for (let i = 0; i < apiCallCount; i++) {
                  const skipCount: number = (i + 1) * 1000;
                  const resultAdditionalCall = await firstValueFrom(this.getObject("IFDWTag", tagPropertyUID, tagPropertyValue, skipCount));
                  if (resultAdditionalCall["@odata.count"] > 0) {
                    _tagOBIDList = [..._tagOBIDList, ...resultAdditionalCall["value"].map(x => x["OBID"])];
                  }
                }
              }
            }
          }
        } catch (error) {}

        createRelUIDList.push({
          reldef: relDefCreationList[relDefIdx].reldef,
          viObjectOBID: _viObjectOBID,
          tagOBIDList: _tagOBIDList
        });
      }

      // CREATE REL
      let totalTagOBIDCount = createRelUIDList.reduce((count, item) => count + item.tagOBIDList.length, 0);

      if (totalTagOBIDCount > 0) {
        let successRelReatedCount = 0;

        for (let createRelIdx = 0; createRelIdx < createRelUIDList.length; createRelIdx++) {
          const currentRelRow = createRelUIDList[createRelIdx];
          const reldef = currentRelRow.reldef;
          const viObjectOBID = currentRelRow.viObjectOBID;

          try {
            const result = await firstValueFrom(this.createVIReportObjectTagRelBulk(reldef, viObjectOBID, currentRelRow.tagOBIDList));
            successRelReatedCount = successRelReatedCount + currentRelRow.tagOBIDList.length;
          } catch (error) { }

          // ADDED

          if (viReportSettings.length > 0) {
            for (const _tagOBID of currentRelRow.tagOBIDList) {
              const viReportPropertyName: string = this.selectedFile.viReportSettings[0].tagPropertyName;
              const viReportPropertyValue: string = _viObject[this.selectedFile.viReportSettings[0].propertyName];

              try {
                const resultTag = await firstValueFrom(this.updateTagProperty(_tagOBID, viReportPropertyName, viReportPropertyValue));
              } catch (error) { }
            }
          }
        }
        gridRow["columnResultRelCreated"] = "Success"
        gridRow["columnResultMessage"] = `${successRelReatedCount} tag relations created`;
      } else {
        gridRow["columnResultRelCreated"] = "Skipped"
        gridRow["columnResultMessage"] = `VI object or tag not found to relate`;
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
    const firstDotIndex = fileName.indexOf(".");
    return firstDotIndex !== -1 ? fileName.slice(firstDotIndex + 1) : '';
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
}
