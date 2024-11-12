import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, of } from "rxjs";
import { SVGIcon, fileCsvIcon, downloadIcon } from "@progress/kendo-svg-icons";
import { FileRestrictions } from "@progress/kendo-angular-upload";
import * as XLSX from 'xlsx';

@Component({
  selector: "app-arm-template-magement",
  templateUrl: "arm-template-magement.component.html",
  styleUrls: ["arm-template-magement.component.css"]
})
export class ARMTemplateManagementComponent implements OnInit {
  public contextInfo: string;

  private contextInfoResponse: IContextInfo;

  /* added */
  public tagClassification: any[] = [];
  public tagClassificationLevel3List: string[] = [];
  public expandedKeys: any[] = [];
  public checkedKeys: any[] = [];
  public selectedKeys: any[] = [];
  public children = (dataitem: any): Observable<any[]> => of(dataitem.ClassificationExpansions);
  public hasChildren = (dataitem: any): boolean => !!dataitem.ClassificationExpansions;

  public dialogOpened = false;
  public files: Array<File>;
  public allowedExtensions: string[] = [".xlsx", ".xls"];
  public uploadValidationMessage: string = "";

  public fileCsvSVG: SVGIcon = fileCsvIcon;
  public downloadSVG: SVGIcon = downloadIcon;

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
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
  }

  private GetClassificationTree(): Observable<any> {
    this.clientCommunicationService.showLoadingIndicator(true);
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/GetClassificationTree`;
    const headers = { Classification: "FTC_Tag_Types", FilterInterfaces: ["IFDWTagClass"], PropertyComparisonForExpansionEdge: "IObject~UID~=~ENV.TAGCLASSIFICATIONSINCREATECONFIG_OR_ALL" };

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
      this.clientCommunicationService.showMessage("Please select a tag classification level 3 to export template.");
    } else {
      if (this.tagClassificationLevel3List.includes(this.selectedKeys[0])) {
        console.log(this.tagClassificationLevel3List.toString());
        this.clientCommunicationService.showMessage("SUCCESS: classifiation level 3");
      } else {
        this.clientCommunicationService.showMessage("Please select a tag classification level 3 to export template.");
      }
    }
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
