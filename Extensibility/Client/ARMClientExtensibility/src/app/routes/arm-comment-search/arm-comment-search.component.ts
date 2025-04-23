import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable } from "rxjs";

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

  public gridData: any[] = [];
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
        this.getEnumListsAndBindDropDownListAsync();
        console.log("finished");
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
    // e1CommentStage
    this.getEnumList('e1CommentStage').subscribe(result => {
      if (result && result["Items"]) {
        const collator = new Intl.Collator(undefined, { numeric: true });
        // const _data = result["Items"].sort((x, y) => x.DisplayAs.localeCompare(y.Name));
        const _data = result["Items"].sort((a, b) => collator.compare(a.DisplayAs, b.DisplayAs));
        this.dataStage = _data;
      }
    });
  }

  private getEnumList(enumListUID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/SelectLists('${enumListUID}')?$expand=Items,Descendants`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.get(url, {headers});
  }
}
