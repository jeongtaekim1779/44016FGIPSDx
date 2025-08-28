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

interface ColumnSetting {
  field: string;
  title: string;
  propertyDef: string;
  multiColumnTitle: string | null;
  width: number;
  mandatory?: boolean;
  type: "text" | "numeric" | "boolean" | "date";
  columns?: ColumnSetting[];
}

@Component({
  selector: "app-arm-comment-create",
  templateUrl: "arm-comment-create.component.html",
  styleUrls: ["arm-comment-create.component.css"],
  encapsulation: ViewEncapsulation.None
})
export class ARMCommentCreateComponent implements OnInit {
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
  public gridColumnSettings: ColumnSetting[] = [];
  public gridColumns: ColumnSetting[] = [];

  // Button control
  public disableAddFileButton: boolean = false;
  public disableStartLoadingButton: boolean = true;
  public disablePauseLoadingButton: boolean = true;

  // Start, Stop process control
  public currentProcessingRowIndex: number = 0;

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
        this.initGrid();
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

  private async initGrid() {
    // 1. get column set OBID
    try {
      const result = await firstValueFrom(this.getColumnSetARMModelReviewComment());
      if (result && result["value"] && result["value"][0]) {
        const _columnSetOBID: string = result["value"][0]["Id"].toString();

        let _columnItemDefList : any[] = [];
        let _columnItemPropertyList : any[] = [];

        // 2. get column items
        try {
          const result2 = await firstValueFrom(this.getSPFColumnSetColumnItem12(_columnSetOBID));
          if (result2 && result2["value"]) {
            _columnItemDefList = result2["value"];
          }
        } catch (error) {
          console.error('getSPFColumnSetColumnItem12 Error:', error);
        }

        // 3. getAllLinkInterfacePropertiesForObject
        try {
          const result2 = await firstValueFrom(this.getAllLinkInterfacePropertiesForObject(_columnSetOBID));
          if (result2 && result2["MRIRelatedObjectValues"]) {
            _columnItemPropertyList = result2["MRIRelatedObjectValues"];
          }
        } catch (error) {
          console.error('getAllLinkInterfacePropertiesForObject Error:', error);
        }

        this.buildGridColumnList(_columnItemDefList, _columnItemPropertyList);
      }
    } catch (error) {
      console.error('Error:', error);
    }
  }

  private getColumnSetARMModelReviewComment(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/ColumnSets?$filter=Name eq 'ARMModelReviewComment'&$top=1000`;
    return this.httpClient.get(url);
  }

  public getSPFColumnSetColumnItem12(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${columnSetOBID}')/SPFColumnSetColumnItem_12?$top=1000&$orderby=OrderValue`;
    return this.httpClient.get(url);
  }

  public getAllLinkInterfacePropertiesForObject(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/GetAllLinkInterfacePropertiesForObject`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });
    const body = `{
      "ObjectID": "${columnSetOBID}",
      "RelDefUIDWithDirection": "+SPFColumnSetColumnItem",
      "ColumnSetUID": "CS_ColumnItemWithRelListEdit"
    }`;
    return this.httpClient.post(url, body, {headers});
  }

  private buildGridColumnList(columnItemDefList: any[], columnItemPropertyList: any[]): void {
    for (const columnItemDef of columnItemDefList) {
      const findItem: any = columnItemPropertyList.find(x => x["otherEndUID"] == columnItemDef["UID"]);

      if (findItem) {
        const _linkProperties = findItem["LinkProperties"];
        const _title = _linkProperties.find(y => y.propertyDefUID === "SPFColumnDisplayAs")?.propertyValue;
        const _multiColumnTitle = columnItemDef["CI_Description"];
        const _mandatory = _linkProperties.find(y => y.propertyDefUID === "SPFCellMandatoryInd")?.propertyValue;
        const _columnSize = _linkProperties.find(y => y.propertyDefUID === "SPFColumnSize")?.propertyValue;

        let newColumnSetting: ColumnSetting = {
          field: columnItemDef["UID"],
          width: Number(_columnSize),
          title: _title ?? "No title",
          propertyDef: columnItemDef["Name"],
          multiColumnTitle: columnItemDef["CI_Description"],
          type: "text",
          mandatory: _mandatory? (_mandatory.toLowerCase() === 'true') : false,
          columns: []
        };

        this.gridColumns.push(newColumnSetting);
        if (!_multiColumnTitle) {
          this.gridColumnSettings.push(newColumnSetting);
        } else {
          const findMultiHeaderColumnExists: any = this.gridColumnSettings.find(x => x["multiColumnTitle"] == _multiColumnTitle);

          if (findMultiHeaderColumnExists) {
            findMultiHeaderColumnExists.columns.push(newColumnSetting);
          } else {
            this.gridColumnSettings.push(newColumnSetting);
          }
        }
      }
    }
  }

  // Button events
  public onAddFileClicked(): void {
    this.fileInput.nativeElement.click();
  }

  public async onStartLoadingClicked() {
    this.disableStartLoadingButton = true;
    this.disablePauseLoadingButton = false;

    let existingCommentObjectChunkList: any = [];
    for (let i = this.currentProcessingRowIndex; i < this.gridData.length; i++) {
      const row = this.gridData[i];
      if (this.disablePauseLoadingButton) return;

      const validationResult = this.getValidationResultForRow(row);
      if (validationResult) {
        row["Status"] = "Failed";
        row["Message"] = validationResult;
        continue;
      }

      // Get existing comments
      if (i % 100 === 0) {
        const start = i;
        const end = Math.min(i + 99, this.gridData.length - 1);
        const objectNamesInRange: string[] = this.gridData.slice(start, end + 1).map(item => item["ARMModelReviewCommentNo"]);

        try {
          const result = await firstValueFrom(this.getModelReviewCommentObjects(objectNamesInRange));
          if (result["value"] && result["value"][0] && result["value"][0]["OBID"]) {
            existingCommentObjectChunkList = result["value"];
          }
        } catch (error) {}
      }

      const findExistingCommentObject = existingCommentObjectChunkList.find(x => x["Name"] === row["ARMModelReviewCommentNo"]);
      if (findExistingCommentObject) {
        const commentOBID = findExistingCommentObject["OBID"];
        const existingRelTagName = findExistingCommentObject["ARMModelReviewCommentFDWTag_12"]["Name"];
        // Update
        // Remove rels
        if (existingRelTagName && (existingRelTagName !== row["ARMModelReviewCommentLineEquipNo"])) {
          try {
            const body = await this.buildJsonBody(row);
            const result = await firstValueFrom(this.deleteRelationship(commentOBID ,"ARMModelReviewCommentFDWTag_12"));
          } catch (error) {}
        }

        try {
          const body = await this.buildJsonBody(row);
          const result = await firstValueFrom(this.updateModelReviewCommentObject(commentOBID ,body));
          row["Status"] = "Success";
        } catch (error) {
          row["Status"] = "Failed";
          row["Message"] = error.error.error.message;
          console.error('CreateModelReviewCommentObject Failed:', error);
        }
      } else {
        // Create
        try {
          const body = await this.buildJsonBody(row, true);
          console.log(body);
          const result = await firstValueFrom(this.createModelReviewCommentObject(body));
          row["Status"] = "Success";
        } catch (error) {
          row["Status"] = "Failed";
          row["Message"] = error.error.error.message;
          console.error('CreateModelReviewCommentObject Failed:', error);
        }
      }

      this.currentProcessingRowIndex += 1;
    }

    // end
    if (this.currentProcessingRowIndex === this.gridData.length) {
      this.disablePauseLoadingButton = true;
      this.clientCommunicationService.showMessage(`Load job was successfully completed.`);
    }
  }

  public onPauseLoadingClicked(): void {
    this.disableStartLoadingButton = false;
    this.disablePauseLoadingButton = true;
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
      this.currentProcessingRowIndex = 0;
      this.disableStartLoadingButton = false;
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

          this.fileHeaders = jsonData.slice(0, 2);
          this.fileContents = jsonData.slice(2);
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
    const definedHeaders = this.settingsService.settings.modelReviewCommentHeaders;
    const isEqual =
      headers.length === 2 &&
      definedHeaders.length === 2 &&
      headers[0].length === definedHeaders[0].length &&
      headers[1].length === definedHeaders[1].length &&
      headers[0].every((val, i) => val === definedHeaders[0][i]) &&
      headers[1].every((val, i) => val === definedHeaders[1][i]);

    if (!isEqual) {
      this.clientCommunicationService.showMessage("Excel file does not have the expected header format.");
    }

    return isEqual;
  }

  private getValidationResultForRow(row: any): string {
    for (const col in row) {
      const value = row[col];
      const columnDef = this.gridColumns.find(x => x.propertyDef === col);

      // mandatory validation
      if (columnDef && columnDef.mandatory) {
        if (!value) {
          return `Required field is missing: ${columnDef.title}`;
        }
      }

      // date validation
      if (col.toLowerCase().endsWith("date") && value) {
        const regex = /^(0[1-9]|[12][0-9]|3[01])-(0[1-9]|1[0-2])-\d{4}$/;
        const valid = regex.test(value);
        if (!valid) {
          return `Date format is invalid: ${columnDef.title}`;
        }
      }

      // boolean validation
      if (col.toLowerCase().endsWith("yn") && value) {
        if (!["Y", "N"].includes(value)) {
          return `Value must be 'Y' or 'N': ${columnDef.title}`;
        }
      }
    }

    return "";
  }

  private buildGridData() {
    this.gridData = [];
    for (const row of this.fileContents) {
      const newRow = {};
      for (let colIndex: number = 0; colIndex < this.gridColumns.length; colIndex++) {
        const property = this.gridColumns[colIndex]["propertyDef"];
        const value = row[colIndex];

        newRow[property] = value;

        // if date format is like 'dd/MM/YYYY', replace all '/' to "-"
        if (property.toLowerCase().endsWith("date") && value) {
          newRow[property] = value.replaceAll("/", "-");
        }
      }
      this.gridData.push(newRow);
    }
  }

  private async buildJsonBody(row: any, isCreation?: boolean): Promise<any> {
    let newRow = {};

    if (isCreation) {
      newRow["Class"] = "ARMModelReviewComment";
      newRow["Name"] = row["ARMModelReviewCommentNo"];
    }

    for (const property in row) {
      const value = row[property];
      if (property.endsWith("YN")) {
        newRow[property] = (value === "Y");
      } else {
        newRow[property] = value;
      }
    }

    try {
      const tagNo = newRow["ARMModelReviewCommentLineEquipNo"];

      if (tagNo) {
        const result = await firstValueFrom(this.getObjectByName("IFDWTag", tagNo));

        if (result && result["value"] && result["value"][0]) {
          const tagOBID: string = result["value"][0]["OBID"];
          if (tagOBID) {
            newRow["ARMModelReviewCommentFDWTag_12@odata.bind"] = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`;
          }
        }
      }
    } catch (error) { }

    return newRow;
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

  /* sdx ootb apis */
  private getObjectByName(interfaceDef: string, name: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq '${interfaceDef}' and Name eq '${name}'&$count=true`;
    const headers = new HttpHeaders({
      "spfconfiguid": this.contextInfoResponse.configs.create
    });

    return this.httpClient.get(url, { headers });
  }

  private deleteRelationship(obid: string, relName: string): Observable<any> {
    let url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${obid}')/${relName}/$ref`;

    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
      'spfdeletetransition': 'Deleted'
    });

    return this.httpClient.delete(url, { headers });
  }

  // Review Comment CRUD
  private getModelReviewCommentObjects(names: string[]): Observable<any> {
    const filterValues = names.map(value => `Name eq '${value}'`).join(" or ");
    const filterQuery = `Interfaces eq 'IARMModelReviewComment' and (${filterValues})`;
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=${filterQuery}&$count=true&$expand=ARMModelReviewCommentFDWTag_12&$top=1000`;
    const headers = new HttpHeaders({
      'Accept': 'application/vnd.intergraph.columnset.CS_ARMModelReviewComment+json',
    });

    return this.httpClient.get(url, {headers});
  }

  private createModelReviewCommentObject(body: any): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.post(url, body, {headers});
  }

  private updateModelReviewCommentObject(obid: string, body: any): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${obid}')`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.patch(url, body, {headers});
  }
}