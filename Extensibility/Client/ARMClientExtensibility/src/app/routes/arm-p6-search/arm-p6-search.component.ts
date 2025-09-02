import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";

import { RowClassArgs } from "@progress/kendo-angular-grid";
import { GanttTaskModelFields, SelectionChangeEvent, TimelineViewType } from "@progress/kendo-angular-gantt";
import { Observable, firstValueFrom } from "rxjs";
import { SVGIcon, hyperlinkOpenIcon } from "@progress/kendo-svg-icons";

@Component({
  selector: "app-arm-p6-search",
  templateUrl: "arm-p6-search.component.html",
  styleUrls: ["arm-p6-search.component.css"],
  encapsulation: ViewEncapsulation.None
})

export class ARMP6SearchComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;

  // Search
  public inputActivityId: string = "";

  // Gantt
  public activeView: TimelineViewType = "year";
  public views: TimelineViewType[] = ["year", "month"];
  public taskData: any[] = [];
  public expandedKeys: any[] = [];
  public selectedKeys: any[] = [];
  public dataModelFields: GanttTaskModelFields = {
    id: "ID",
    start: "BL_PROJECT_EARLY_START",
    end: "BL_PROJECT_EARLY_FINISH",
  };

  // SVG Icons
  public hyperlinkOpenSVG: SVGIcon = hyperlinkOpenIcon;

  // dialog - object clicked
  public openObjectDialog: boolean = false;
  public dialogTagDocGridData: any[] = [];
  public selectedTask: any;
  // public selectedObject: any;
  // public selectedDocumentRevision: any;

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
        this.initGantt();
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

  private async initGantt() {
    this.clientCommunicationService.showLoadingIndicator(true);

    // get gantt data from API
    try {
      const result = await firstValueFrom(this.getActivities());
      if (result) {
        const data: any[] = result;

        for (const row of data) {
          row["BL_PROJECT_EARLY_START"] = this.safeParseDate(row["BL_PROJECT_EARLY_START"]);
          row["BL_PROJECT_EARLY_FINISH"] = this.safeParseDate(row["BL_PROJECT_EARLY_FINISH"]);
        }

        this.taskData = data;

        if (data.length === 0) {
          this.clientCommunicationService.showMessage(`No activities found for '${this.contextInfoResponse.configs.create}'`);
        }
      }
    } catch (error) {
      console.error('Error:', error);
      this.clientCommunicationService.showMessage(`Cannot get activities: ${error.error.error.message}`);
    }

    this.setInitialExpansionByLevel(4);
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public setInitialExpansionByLevel(level: number) {
    const expand = this.taskData.filter(x => x.LEVEL <= level && x.HASCHILD === true).map(x => x.ID);

    this.expandedKeys = expand;
  }

  public rowClass = (args: RowClassArgs) => {
    const dataItem = args.dataItem;
    if (dataItem && typeof dataItem.LEVEL === 'number' && dataItem.HASCHILD) {
      return { [`level-${dataItem.LEVEL}-row`]: true };
    }
    return { [`task-row`]: true};
  };

  //
  public async onSearchClicked() {
    if (!this.inputActivityId) return;

    this.clientCommunicationService.showLoadingIndicator(true);
    const result = this.taskData.filter(x => x.ACTIVITY_ID.includes(this.inputActivityId.trim())).map(x => x.PARENT_TASK_ID);

    // 재귀적으로 추가
    const visited = new Set<number>();
    const stack: number[] = [...result];

    while (stack.length > 0) {
      const currentId = stack.pop();
      if (currentId == null || visited.has(currentId)) continue;

      visited.add(currentId);

      const currentItem = this.taskData.find(x => x.ID === currentId);
      if (currentItem && currentItem.PARENT_TASK_ID != null) {
        stack.push(currentItem.PARENT_TASK_ID);
      }
    }

    const finalResult: number[] = Array.from(visited).sort((a, b) => a - b);

    if (finalResult && finalResult.length) {
      this.expandedKeys = finalResult;
    } else {
      this.clientCommunicationService.showMessage(`No matching results found.`);
    }
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  /* dialog */
  public async openTagDialog(taskRow: any) {
    this.openObjectDialog = true;
    this.dialogTagDocGridData = [];
    this.selectedTask = taskRow; // for displaying on dialog

    const type: "TAG"|"CWP" = taskRow["TAG"] ? "TAG" : "CWP";
    const typeInterfaceName: string = type === "TAG" ? "IFDWTag" : "IARMCWP";
    const typeRelDefName: string = type === "TAG" ? "EDG_SPFNTagToDocument" : "ARMCWPFDWTag_12";

    const tagNameList: string [] = taskRow["TAG"].split(",").map(item => item.trim()).filter(item => item.length > 0).sort();
    const cwpNameList: string [] = taskRow["CWP_CODE"].split(",").map(item => item.trim()).filter(item => item.length > 0).sort();
    let objectNameList: string[] = [...tagNameList, ...cwpNameList];

    this.clientCommunicationService.showLoadingIndicator(true);

    const chunkSize = 100;
    const totalSize = objectNameList.length;
    let pushIndex = 1;
    for (let i = 0; i < totalSize; i += chunkSize) {
      const chunkNames = objectNameList.slice(i, i + chunkSize);
      try {
        const result = await firstValueFrom(this.getObjectsWithDocRevRels(typeInterfaceName, chunkNames, typeRelDefName));
        if (result && result["value"]) {
          this.clientCommunicationService.showLoadingIndicator(false);
          const tagResult: any[] = result["value"];
          for (const tag of tagResult) {
            const docRevRel: any[] = tag[typeRelDefName];
            for (const docRev of docRevRel) {
              // this.dialogTagDocGridData = [
              //   ...this.dialogTagDocGridData,
              //   {
              //     No: pushIndex,
              //     Tag_UID: tag["UID"],
              //     Tag_Name: tag["Name"],
              //     Document_OBID: docRev["OBID"],
              //     Document_Name: docRev["Name"]
              //   }
              // ];
              // pushIndex++;
              // "Name" 속성에 "S3D"가 포함된 경우만 추가 - 20250902
              if (docRev["Name"] && docRev["Name"].includes("S3D")) {
                this.dialogTagDocGridData = [
                  ...this.dialogTagDocGridData,
                  {
                    No: pushIndex,
                    Tag_UID: tag["UID"],
                    Tag_Name: tag["Name"],
                    Document_OBID: docRev["OBID"],
                    Document_Name: docRev["Name"]
                  }
                ];
                pushIndex++;
              }
            }
          }
        }
      } catch (error) {
        this.clientCommunicationService.showLoadingIndicator(false);
        console.error('Error Occured:', error);
      }
    }
  }

  public async onViewDocumentClicked(objectRow: any) {
    // get document version info
    let selectedDocVer: any;
    try {
      const result = await firstValueFrom(this.getObjectByOBID(objectRow["Document_OBID"], "EDG_LatestVersion"));
      if (result && result["value"] && result["value"].length > 0) {
        selectedDocVer = result["value"][0];
      }
    } catch (error) { }

    // get EDG_SPFViewableFiles
    try {
      const result = await firstValueFrom(this.getObjectByOBID(selectedDocVer["OBID"], "EDG_SPFViewableFiles"));
      if (result && result["value"]) {
        const _binzFile = result["value"].find(x => x["Name"]?.toLowerCase().includes("binz"));
        if (_binzFile) {
          const url = this.buildViewAndMarkupURL(_binzFile, objectRow, selectedDocVer);
          window.open(url);
        }
      }
    } catch (error) { }
  }

  // private buildViewAndMarkupURL(binzFile: any, objectRow: any, selectedDocVer: any): string {
  //   let result: string = "";
  //   const baseURL: string = `${this.settingsService.settings.clientUrl}/#/viewAndMarkup;`;

  //   result += baseURL;
  //   result += `apiParam1=FRAME;`;
  //   result += `apiParam3=True;`;
  //   result += `apiParam4=${encodeURIComponent(`ISPFDocumentRevision=SPFRevState=e1WORKING|e1CURRENT`)};`;
  //   result += `apiParam7=CS_CopyToLocalColumnSet;`;
  //   result += `apiParam13=IFDWTag;`;
  //   result += `apiParam15=False;`;
  //   result += `apiParam16=${encodeURIComponent(`CS_MarkupLayerManager`)};`;

  //   result += `config=${encodeURIComponent(`["${this.contextInfoResponse.configs.create}"]`)};`;
  //   result += `MethodOBID=${encodeURIComponent(`000ETIA`)};`;
  //   result += `ContextObjectOBIDs=${encodeURIComponent(`["${selectedDocVer["OBID"]}"]`)};`;
  //   result += `data=${encodeURIComponent(`{"selectUIDs":["${objectRow["Tag_UID"]}"]}`)};`;
  //   result += `DisplayName=${encodeURIComponent(`View ${objectRow["Tag_Name"]} in ${selectedDocVer["Name"]}`)};`;
  //   result += `file=${encodeURIComponent(`{"obid":"${binzFile["OBID"]}","name":"${binzFile["Name"]}","config":"${this.contextInfoResponse.configs.create}","entityType":"SPFDesignFile","queryContextConfig":"${this.contextInfoResponse.configs.create}"}`)};`;
  //   result += `fileComposition=${encodeURIComponent(`{"obid":"${selectedDocVer["OBID"]}","name":"${selectedDocVer["Name"]}","config":"${this.contextInfoResponse.configs.create}","entityType":"FDWDocumentVersion","data":{"Description":"${selectedDocVer["CI_Description"]}","UID":"${selectedDocVer["UID"]}"},"queryContextConfig":"${this.contextInfoResponse.configs.create}"}`)};`;

  //   return result;
  // }

  private buildViewAndMarkupURL(binzFile: any, objectRow: any, selectedDocVer: any): string {
    const baseURL: string = `${this.settingsService.settings.clientUrl}/#/viewAndMarkup;`;

    const config = this.contextInfoResponse.configs.create;
    const methodOBID = "000ETIA";
    const contextOBID = selectedDocVer["OBID"];
    const selectUID = objectRow["Tag_UID"];
    const fileOBID = binzFile["OBID"];
    const fileCompositionOBID = selectedDocVer["OBID"];

    const result = [
      baseURL,
      `config=${encodeURIComponent(`["${config}"]`)}`,
      `MethodOBID=${encodeURIComponent(methodOBID)}`,
      `ContextObjectOBIDs=${encodeURIComponent(`["${contextOBID}"]`)}`,
      `data=${encodeURIComponent(JSON.stringify({ selectUIDs: [selectUID] }))}`,
      `ClientAPI=Navigate`,
      `fileOBID=${encodeURIComponent(fileOBID)}`,
      `fileCompositionOBID=${encodeURIComponent(fileCompositionOBID)}`,
      `fileConfig=${encodeURIComponent(config)}`
    ].join(";");

    return result;
  }

  /* api */
  private getActivities(): Observable<any> {
    const url = `${this.settingsService.settings.customApiUrl}/P6ActivityDetails/${this.contextInfoResponse.configs.create}`;

    const httpOptions = {
      headers: new HttpHeaders({
        'Accept': 'application/json'
      })
    };

    return this.httpClient.get<any>(url, httpOptions);
  }

  private getObjectsWithDocRevRels(interfaceName: string, names: string[], relDefName: string): Observable<any> {
    const filterValues = names.map(name => `Name eq '${name}'`).join(" or ");
    const filterQuery = `Interfaces eq '${interfaceName}' and (${filterValues})`;
    const encodedFilter = encodeURIComponent(filterQuery);

    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$top=1000&$count=true&$filter=${encodedFilter}&$expand=${relDefName}($top=1000)`;
    const headers = new HttpHeaders({
      "spfconfiguid": this.contextInfoResponse.configs.create
    });

    return this.httpClient.get(url, { headers });
  }

  private getObjectByOBID(obid: string, relName?: string): Observable<any> {
    let url = "";
    if (relName) {
      url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${obid}')/${relName}?&$count=true`;
    } else {
      url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${obid}')?&$count=true`;
    }
    const headers = new HttpHeaders({
      "spfconfiguid": this.contextInfoResponse.configs.create
    });

    return this.httpClient.get(url, { headers });
  }

  /* private functions */
  private safeParseDate(dateString: string): Date | null {
    const date = new Date(dateString);

    if (!isNaN(date.getTime())) {
      return date;
    } else {
      return null;
    }
  }
}
