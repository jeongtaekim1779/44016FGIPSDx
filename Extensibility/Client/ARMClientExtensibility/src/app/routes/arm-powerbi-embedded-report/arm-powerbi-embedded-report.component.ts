import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";

import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Observable } from "rxjs";

import * as pbi from 'powerbi-client';

@Component({
  selector: "app-arm-powerbi-embedded-report",
  templateUrl: "arm-powerbi-embedded-report.component.html",
  styleUrls: ["arm-powerbi-embedded-report.component.css"]
})
export class ARMPowerbiEmbeddedReportComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;
  private workspaceId: string = "";
  private reportId: string = "";
  private embedParams: any = {};

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient,
    private sanitizer: DomSanitizer
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  sanitizeUrl(url: string): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  ngOnInit(): void {
    // get the context information about the object selected in the web client
    // Multiple items are supported.
    this.clientCommunicationService.getContextInformation().subscribe(
      (contextInfo: IContextInfo) => {
        this.contextInfoResponse = contextInfo;
        this.contextInfo = JSON.stringify(contextInfo, undefined, "  ");

        if (contextInfo.params.apiParam2) {
          this.workspaceId = contextInfo.params.apiParam2;
          this.reportId = contextInfo.params.apiParam3;
          this.getPowerBIReport(this.workspaceId, this.reportId).subscribe({
            next: (response) => {
              this.embedParams = response;
              this.clientCommunicationService.showLoadingIndicator(false);
              if (this.embedParams && Object.keys(this.embedParams).length > 0) {
                const embedConfig: pbi.IEmbedConfiguration = {
                  type: "report",
                  tokenType: pbi.models.TokenType.Embed,
                  accessToken: this.embedParams.EmbedToken.Token,
                  embedUrl: this.embedParams.EmbedReport[0].EmbedUrl,
                  id: this.embedParams.EmbedReport[0].ReportId,
                  settings: {
                    panes: {
                      filters: {
                        visible: false
                      },
                      pageNavigation: {
                        visible: true
                      }
                    }
                  }
                };

                const powerBiContainer = document.getElementById('powerBiContainer');
                console.log(powerBiContainer);
                if (powerBiContainer) {
                  const powerbi = new pbi.service.Service(pbi.factories.hpmFactory, pbi.factories.wpmpFactory, pbi.factories.routerFactory);
                  powerbi.embed(powerBiContainer, embedConfig);
                }
              }
            },
            error: (error) => {
              alert("An error occured.");
              console.error('Error refreshing data:', error);
              this.clientCommunicationService.showLoadingIndicator(false);
            },
          });
        }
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

  public getPowerBIReport(workspaceId: string, reportId: string): Observable<any> {
    const url = `${this.settingsService.settings.customApiUrl}/EmbedInfo/${workspaceId}/${reportId}`;
    return this.httpClient.get<any>(url);
  }
}
