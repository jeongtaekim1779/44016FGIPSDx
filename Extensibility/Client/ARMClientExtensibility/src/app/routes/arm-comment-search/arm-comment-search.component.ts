import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom } from "rxjs";
import { SelectableSettings, SelectionEvent } from "@progress/kendo-angular-grid";
interface ColumnSetting {
  field: string;
  title: string;
  multiColumnTitle: string | null;
  width: number;
  mandatory?: boolean;
  type: "text" | "numeric" | "boolean" | "date";
  columns?: ColumnSetting[];
}

@Component({
  selector: "app-arm-comment-search",
  templateUrl: "arm-comment-search.component.html",
  styleUrls: ["arm-comment-search.component.css"],
  encapsulation: ViewEncapsulation.None
})
export class ARMCommentSearchComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;

  // DROPDOWNLIST binding data
  public dataStage: any[] = [];
  public dataCategory: any[] = [];
  public dataStatus: any[] = [];
  public dataPriority: any[] = [];
  public dataConfirmStatus: any[] = [];
  public dataActionDiscipline: any[] = [];

  // INPUT & DROPDOWNLIST current input values
  public inputStage: string = "";
  public inputCommentNo: string = "";
  public inputArea: string = "";
  public inputUnit: string = "";
  public inputLineEquipNo: string = "";
  public inputCommentCategory: string = "";
  public inputCommentStatus: string = "";
  public inputConfirmStatus: string = "";
  public inputPriority: string = "";
  public inputActionBy: string = "";
  public checkboxActionBy: boolean = true;
  public inputCommentBy: string = "";

  // Etc.
  public disableTransaction: boolean = true;
  public gridData: any[] = [];
  public gridColumnSettings: ColumnSetting[] = [];
  public gridColumns: ColumnSetting[] = [];

  // Grid-Selection
  public selectedCommentOBIDs: any[] = [];
  public selectableSettings: SelectableSettings = {
    enabled: true,
    mode: "multiple",
  };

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
        this.getEnumListsAndBindDropDownListAsync();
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

  private getEnumListsAndBindDropDownListAsync() {
    const enumMap: { uid: string, target: string }[] = [
      { uid: 'e1CommentStage', target: 'dataStage' },
      { uid: 'e1CommentCategory', target: 'dataCategory' },
      { uid: 'e1CommentStatus', target: 'dataStatus' },
      { uid: 'e1CommentPriority', target: 'dataPriority' },
      { uid: 'e1CommentConfirmStatus', target: 'dataConfirmStatus' },
      { uid: 'e1CommentActionDiscipline', target: 'dataActionDiscipline' }
    ];

    const collator = new Intl.Collator(undefined, { numeric: true });

    enumMap.forEach(item => {
      this.getEnumList(item.uid).subscribe(result => {
        if (result?.Items) {
          const sorted = result.Items.sort((a, b) => collator.compare(a.DisplayAs, b.DisplayAs));
          (this as any)[item.target] = sorted;  // `target`을 string으로 처리
        }
      });
    });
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
          field: columnItemDef["CI_Name"],
          width: Number(_columnSize),
          title: _title ?? "No title",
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

    console.log("⭐ gridColumnSettings: ");
    console.log(this.gridColumnSettings);
  }

  public onClearClicked(): void {
    this.inputStage = "";
    this.inputCommentNo = "";
    this.inputArea = "";
    this.inputUnit = "";
    this.inputLineEquipNo = "";
    this.inputCommentCategory = "";
    this.inputCommentStatus = "";
    this.inputConfirmStatus = "";
    this.inputPriority = "";
    this.inputActionBy = "";
    this.checkboxActionBy = true;
    this.inputCommentBy = "";
  }

  public onSearchClicked(): void {
    this.gridData = [];
    this.clientCommunicationService.showLoadingIndicator(true);
    this.getModelReviewCommentObject().subscribe(result => {
      this.clientCommunicationService.showLoadingIndicator(false);
      if (result?.value) {
        this.gridData = result["value"];
      }

      this.messageService.add({
        severity: "info",
        summary: "Info",
        detail: `${result["@odata.count"]} data found.`,
        sticky: false,
        life: 2500
      });
    });
  }

  public onGridSelectionChange(event: SelectionEvent) {
    console.log(this.selectedCommentOBIDs);
    console.log(event);

    if (this.selectedCommentOBIDs.length > 0) {
      this.disableTransaction = false;
    } else {
      this.disableTransaction = true;
    }
  }

  public onCreateTagClicked(): void {
    alert("onCreateTagClicked");
  }

  public onCreateTagListClicked(): void {
    alert("onCreateTagListClicked");
  }

  public onEditClicked(): void {
    alert("onEditClicked");
  }

  public onSaveClicked(): void {
    alert("onSaveClicked");
  }

  public onDeleteClicked(): void {
    alert("onDeleteClicked");
  }

  /* sdx ootb apis */
  private getEnumList(enumListUID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/SelectLists('${enumListUID}')?$expand=Items,Descendants`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.get(url, {headers});
  }

  public getColumnSetARMModelReviewComment(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/ColumnSets?$filter=Name eq 'ARMModelReviewComment'&$top=1000`;
    return this.httpClient.get(url);
  }

  public getSPFColumnSetColumnItem12(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${columnSetOBID}')/SPFColumnSetColumnItem_12?$top=1000&$orderby=OrderValue`;
    return this.httpClient.get(url);
  }

  public getAllLinkInterfacePropertiesForObject(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/GetAllLinkInterfacePropertiesForObject`;
    const body = `{
      "ObjectID": "${columnSetOBID}",
      "RelDefUIDWithDirection": "+SPFColumnSetColumnItem",
      "ColumnSetUID": "CS_ColumnItemWithRelListEdit"
    }`;
    return this.httpClient.post(url, body);
  }

  private getModelReviewCommentObject(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IARMModelReviewComment'&$count=true`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.get(url, {headers});
  }
}
