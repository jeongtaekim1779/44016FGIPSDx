import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom } from "rxjs";
import { SeriesLabels } from "@progress/kendo-angular-charts";
import { SVGIcon, fileExcelIcon } from "@progress/kendo-svg-icons";

import { inconsistencyData } from './inconsistencyData';
import { completenessData } from './completenessData';
import { completenessDefData } from './completenessDefData';

@Component({
  selector: "app-arm-inconsistency-report",
  templateUrl: "arm-inconsistency-report.component.html",
  styleUrls: ["arm-inconsistency-report.component.css"],
  encapsulation: ViewEncapsulation.None
})
export class ARMInconsistencyReportComponent implements OnInit {
  public contextInfo: string;

  private contextInfoResponse: IContextInfo;

  /* added */
  public selectedFeatureIdx: number = 0;
  public titleGrid: string = "Tag Consistency Report";
  public titleChart: string = "Tag Consistency Chart";
  public excelSVG: SVGIcon = fileExcelIcon;
  public settingsInconsistencyReport: any;

  private configList: any[]= [];
  public projectList: any[] = [];
  public currentCreateConfigUID: string = "";

  public inconsistencyRawData: any[] = [];
  public inconsistencyGridData: any[] = [];
  public inconsistencyGridDataDetail: any[] = [];
  public inconsistencyChartData: any[] = [];
  public inconsistencyDialogOpened: boolean = false;

  public completenessAlreadyLoaded: boolean = false;

  public completenessDefData: any[] = [];
  public completenessRawData: any[] = [];
  public completenessGridData: any[] = [];
  public completenessGridDataDetail: any[] = [];
  public completenessChartData: any[] = [];

  public seriesLabels: SeriesLabels = {
    visible: true,
    padding: 1,
    color: "#626880",
    font: "bold 12px Arial, sans-serif",
  };

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
    this.settingsInconsistencyReport = this.settingsService.settings.inconsistencyReport;
  }

  ngOnInit(): void {
    this.inconsistencyRawData = inconsistencyData;
    this.completenessDefData = completenessDefData;
    this.completenessRawData = completenessData;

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

  public switchFeature(featureIdx: number) {
    /*
     * 0: Consistency Report
     * 1: Attribute Completeness
     */
    if (this.selectedFeatureIdx == featureIdx) return;

    this.selectedFeatureIdx = featureIdx;
    switch (this.selectedFeatureIdx) {
      case 0:
        this.titleGrid = "Tag Consistency Report";
        this.titleChart = "Tag Consistency Chart";
        break;
      case 1:
        this.clientCommunicationService.showLoadingIndicator(true);
        this.titleGrid = "Attribute Completeness Report";
        this.titleChart = "Attribute Completeness Chart";
        if (!this.completenessAlreadyLoaded)
          this.loadAndBindCompletenessData();
          this.clientCommunicationService.showLoadingIndicator(false);
        break;
    }
  }

  public async init() {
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

    // get projects
    try {
      const result = await firstValueFrom(this.getProjects());
      if (result && result["value"]) {
        this.projectList = result["value"];
      }
    } catch (error) {
      console.error('Error:', error);
    }

    this.clientCommunicationService.showLoadingIndicator(true);
    // by default, load inconsistency data
    this.buildGridInconsistencyData();
    this.inconsistencyChartData = this.getConsistencySeriesItems();
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public loadAndBindCompletenessData() {
    this.clientCommunicationService.showLoadingIndicator(true);
    this.buildGridCompletenessData();
    this.completenessChartData = this.getCompletenessSeriesItems();
    this.completenessAlreadyLoaded = true;
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public setCurrentConfigAndParentConfig(): void {
    const createScopeSelected: any = this.configList.find(x => x.CreateSelected == true);

    if (createScopeSelected) {
      this.currentCreateConfigUID =  createScopeSelected.ConfigUID;
    }
  }

  public getColorByRatioValue(value: number): string {
    if (value >= 90) {
      return "#2ECC71"; // green
    } else if (value < 70) {
      // return "#E74C3C"; // red
      return "#e74c3ca3";
    } else {
      return "#F1C40F"; // yellow
    }
  }

  // Inconsistency Report functions
  public buildGridInconsistencyData(): void {
    /*  {
          "project": "",
          "PipingQtyConsistency": 0,
          "PipingQtyAll": 0,
          "PipingQtyToString": "",
          "PipingRatio": 0,
          "PipingRatioColor": ""
          "ElectricalQtyConsistency": 0,
          "ElectricalQtyAll": 0,
          "ElectricalQtyToString": "",
          "ElectricalRatio": 0,
          "ElectricalRatioColor": ""
          },
          ...
        }*/
    this.projectList.forEach(projectObject => {
      this.inconsistencyGridData.push({
        projectUID: projectObject.UID,
        projectDecription: projectObject.Description,
      });

      this.settingsInconsistencyReport.disciplineList.forEach(discipline => {
        let QtyConsistency: number = this.getConsistencyTagCount(projectObject.UID, discipline);
        let QtyAll: number = this.getTagCount(projectObject.UID, discipline);
        let QtyToString: string = `${QtyConsistency}/${QtyAll}`;
        let Ratio: number = QtyAll === 0? 0 : Math.floor((QtyConsistency/QtyAll) * 100);
        let RatioColor: string = this.getColorByRatioValue(Ratio);

        const dataIndex = this.inconsistencyGridData.findIndex(x => x.projectUID == projectObject.UID);
        this.inconsistencyGridData[dataIndex][discipline + "QtyConsistency"] = QtyConsistency;
        this.inconsistencyGridData[dataIndex][discipline + "QtyAll"] = QtyAll;
        this.inconsistencyGridData[dataIndex][discipline + "QtyToString"] = QtyToString;
        this.inconsistencyGridData[dataIndex][discipline + "Ratio"] = Ratio;
        this.inconsistencyGridData[dataIndex][discipline + "RatioColor"] = RatioColor;
      });
    });

    console.log(this.inconsistencyGridData);
  }

  private getConsistencyTagCount(config: string, discipline: string): number {
    return this.inconsistencyRawData.filter(
      item => item.CONFIG === config
        && item.DISCIPLINE === discipline
        && item.SPID_YN === 1
        && item.S3D_YN === 1
      ).length;
  }

  private getTagCount(config: string, discipline: string): number {
    return this.inconsistencyRawData.filter(item => item.CONFIG === config && item.DISCIPLINE === discipline).length;
  }

  public getConsistencySeriesItems(): any[] {
    let seriesItems: any[] = [];

    this.projectList.forEach(projectObject => {
      const projectDescription = projectObject.Description;

      seriesItems.push({
        projectDescription: projectDescription,
        chartData: []
      });

      this.settingsInconsistencyReport.disciplineList.forEach(discipline => {
        const dataIndex = seriesItems.findIndex(x => x.projectDescription == projectDescription);
        if (dataIndex === -1) return;

        let disciplineItem: any = {
          discipline : discipline,
          value : this.inconsistencyGridData[dataIndex][`${discipline}Ratio`] || 0,
          valueColor : this.inconsistencyGridData[dataIndex][`${discipline}RatioColor`] || ""
        };

        seriesItems[dataIndex].chartData.push(disciplineItem);
      });
    })

    console.log(seriesItems);
    return seriesItems;
  }

  // Inconsistency Report modal
  public showDetailModal(projectUID: string, discipline: string) {
    this.inconsistencyDialogOpened = true;
    this.inconsistencyGridDataDetail = [];

    this.clientCommunicationService.showLoadingIndicator(true);

    const copiedIconsistencyRawData = JSON.parse(JSON.stringify(this.inconsistencyRawData));
    this.inconsistencyGridDataDetail = copiedIconsistencyRawData.filter(item => item.CONFIG === projectUID && item.DISCIPLINE === discipline);
    this.inconsistencyGridDataDetail.forEach(element => {
      element.SPID_YN = element.SPID_YN == 1? "Y" : "N";
      element.SPID_IGNORE_YN = element.SPID_IGNORE_YN == 1? "Y" : "N";
      element.S3D_YN = element.S3D_YN == 1? "Y" : "N";
      element.S3D_IGNORE_YN = element.S3D_IGNORE_YN == 1? "Y" : "N";
      element.EXT_YN = (
        element.SPID_YN === "Y"
        && element.S3D_YN === "Y"
      ) ? "Y" : "N";
    });

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  // Completeness functions
  public buildGridCompletenessData(): void {
    /*
        {
          "project": "",
          "PipingQtyConsistency": 0,
          "PipingQtyAll": 0,
          "PipingQtyToString": "",
          "PipingRatio": 0,
          "PipingRatioColor": ""
          "ElectricalQtyConsistency": 0,
          "ElectricalQtyAll": 0,
          "ElectricalQtyToString": "",
          "ElectricalRatio": 0,
          "ElectricalRatioColor": ""
          },
          ...
        }
    */

    //
    this.projectList.forEach(projectObject => {
      this.completenessGridData.push({
        projectUID: projectObject.UID,
        projectDecription: projectObject.Description,
      });

      this.settingsInconsistencyReport.disciplineList.forEach(discipline => {
        let QtyConsistency: number = this.getCompletenessTagCount(projectObject.UID, discipline);
        let QtyAll: number = this.getCompletenessAllTagCount(projectObject.UID, discipline);
        let QtyToString: string = `${QtyConsistency}/${QtyAll}`;
        let Ratio: number = QtyAll === 0? 0 : Math.floor((QtyConsistency/QtyAll) * 100);
        let RatioColor: string = this.getColorByRatioValue(Ratio);

        const dataIndex = this.completenessGridData.findIndex(x => x.projectUID == projectObject.UID);
        this.completenessGridData[dataIndex][discipline + "QtyConsistency"] = QtyConsistency;
        this.completenessGridData[dataIndex][discipline + "QtyAll"] = QtyAll;
        this.completenessGridData[dataIndex][discipline + "QtyToString"] = QtyToString;
        this.completenessGridData[dataIndex][discipline + "Ratio"] = Ratio;
        this.completenessGridData[dataIndex][discipline + "RatioColor"] = RatioColor;
      });
    });

    console.log(this.completenessGridData);
  }

  private getCompletenessTagCount(config: string, discipline: string): number {
    let count: number = 0;
    const filteredCompletenessRawData = this.completenessRawData.filter(item =>
      item.CONFIG === config
      && item.DISCIPLINE === discipline
      && item.PROPERTY_UID !== "Name"
    );

    filteredCompletenessRawData.forEach(element => {
      const idx = this.completenessDefData.findIndex(x => x.TAGCLASS == element.TAGCLASS && x.PROPERTY_UID == element.PROPERTY_UID);

      if (idx > -1) {
        if (this.completenessDefData[idx].PROPERTY_MANDATORY === "Y") count++;
      }
    });
    return count;
  }

  private getCompletenessAllTagCount(config: string, discipline: string): number {
    let count: number = 0;
    const filteredCompletenessRawData = this.completenessRawData.filter(item =>
      item.CONFIG === config
      && item.DISCIPLINE === discipline
      && item.PROPERTY_UID === "Name");

    filteredCompletenessRawData.forEach(element => {
      count = count + this.completenessDefData.filter(x => x.TAGCLASS == element.TAGCLASS && x.PROPERTY_MANDATORY === "Y").length;
    });
    return count;
  }

  public getCompletenessSeriesItems(): any[] {
    let seriesItems: any[] = [];

    this.projectList.forEach(projectObject => {
      const projectDescription = projectObject.Description;

      seriesItems.push({
        projectDescription: projectDescription,
        chartData: []
      });

      this.settingsInconsistencyReport.disciplineList.forEach(discipline => {
        const dataIndex = seriesItems.findIndex(x => x.projectDescription == projectDescription);
        if (dataIndex === -1) return;

        let disciplineItem: any = {
          discipline : discipline,
          value : this.completenessGridData[dataIndex][`${discipline}Ratio`] || 0,
          valueColor : this.completenessGridData[dataIndex][`${discipline}RatioColor`] || ""
        };

        seriesItems[dataIndex].chartData.push(disciplineItem);
      });
    })

    console.log(seriesItems);
    return seriesItems;
  }
  // Completeness modal

  // Web APIs
  public getConfigs(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Configs`;
    return this.httpClient.get(url);
  }

  public getProjects(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Projects`;
    const headers = new HttpHeaders({
      "SPFConfigUID": this.currentCreateConfigUID
    });
    return this.httpClient.get(url, {headers});
  }
}
