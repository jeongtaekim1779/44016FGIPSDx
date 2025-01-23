import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation, ViewChild } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom } from "rxjs";
import { SeriesLabels } from "@progress/kendo-angular-charts";
import { SVGIcon, fileExcelIcon, cancelIcon, pencilIcon, saveIcon} from "@progress/kendo-svg-icons";

import { completenessData } from './completenessData';
import { completenessDefData } from './completenessDefData';
import { GridClipboardItem, GridComponent } from "@progress/kendo-angular-grid";
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { process } from "@progress/kendo-data-query";
import { ExcelExportData } from "@progress/kendo-angular-excel-export";
import { Router } from '@angular/router';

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
  @ViewChild('gridConsistencyDetails') gridConsistencyDetails;

  public selectedFeatureIdx: number = 0;
  public titleGrid: string = "Tag Consistency Report";
  public titleChart: string = "Tag Consistency Chart";
  public excelSVG: SVGIcon = fileExcelIcon;
  public editIcon: SVGIcon = pencilIcon;
  public saveIcon: SVGIcon = saveIcon;
  public cancelIcon: SVGIcon = cancelIcon;

  public settingsInconsistencyReport: any;

  private configList: any[]= [];
  public selectedProjectList: any[] = [];
  public currentCreateConfigUID: string = "";

  public consistencySummary: any[] = [];
  public consistencyGridData: any[] = [];
  public consistencyDetails: any[] = [];
  public consistencyChartData: any[] = [];
  public originalConsistencyDetails: any[] = [];
  public consistencyDetailsForm: FormGroup;
  public openConsistencyDialog: boolean = false;

  public completenessAlreadyLoaded: boolean = false;

  public completenessDefData: any[] = [];
  public completenessRawData: any[] = [];
  public completenessGridData: any[] = [];
  public completenessGridDataDetail: any[] = [];
  public completenessChartData: any[] = [];
  public openCompletenessDialog: boolean = false;

  public isAdministrator: boolean = false;
  public isConsistencyModalEditMode: boolean = false;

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
    private httpClient: HttpClient,
    private formBuilder: FormBuilder,
    private router: Router
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
    this.settingsInconsistencyReport = this.settingsService.settings.inconsistencyReport;
    this.allData = this.allData.bind(this);
  }

  ngOnInit(): void {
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

  reset() {
    const currentUrl = this.router.url;
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigateByUrl(currentUrl);
    });
  }

  public refreshReportData() {
    const userConfirmed = window.confirm('Would you like to proceed with updating the report data? It will take no more than 5 minutes.');

    if (userConfirmed) {
      this.clientCommunicationService.showLoadingIndicator(true);
      this.refreshConsistencyData().subscribe({
        next: (response) => {
          alert("The request has been successfully completed. Click OK to refresh current screen.");
          this.clientCommunicationService.showLoadingIndicator(false);
          this.reset();
        },
        error: (error) => {
          alert("An error occured.");
          console.error('Error refreshing data:', error);
          this.clientCommunicationService.showLoadingIndicator(false);
        },
      });
    }
  }

  public async init() {
    // get configs
    try {
      const result = await firstValueFrom(this.getConfigs());
      if (result && result["value"]) {
        this.configList = result["value"];
        this.setCurrentConfigAndParentConfig();
        for (const currentConfig of this.configList) {
          this.selectedProjectList.push({
            UID: currentConfig["ConfigUID"],
            Description: currentConfig["Description"]
          });
        }
      }
    } catch (error) {
      console.error('Error:', error);
    }

    // get roles
    try {
      const result = await firstValueFrom(this.getRoles());
      if (result && result["value"]) {
        const userRoles = result["value"];

        const idx = userRoles.findIndex(x => x["RoleUID"] === "RL_SENA" && x["Selected"] === true);
        if (idx > -1) {
          this.isAdministrator = true;
        }
      }
    } catch (error) {
      console.error('Error:', error);
    }

    // get consistency summary
    try {
      const result = await firstValueFrom(this.getConsistencyTagSummary());
      if (result) {
        this.consistencySummary = result;
      }
    } catch (error) {
      console.error('Error:', error);
    }

    this.clientCommunicationService.showLoadingIndicator(true);
    // by default, load inconsistency data
    this.buildGridInconsistencyData();
    this.consistencyChartData = this.getConsistencySeriesItems();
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
    const consistencyTagSummaryByConfig = this.consistencySummary.reduce((acc, item) => {
      if (!acc[item.CONFIG]) {
        acc[item.CONFIG] = [];
      }
      acc[item.CONFIG].push(item);
      return acc;
    }, {} as Record<string, any[]>);

    for (const currentConfig in consistencyTagSummaryByConfig) {
      const idx = this.selectedProjectList.findIndex(config => config.UID == currentConfig);
      if (idx == -1) {
        continue;
      }

      let _rawToInsert: any = {};
      _rawToInsert["projectUID"] = this.selectedProjectList[idx].UID;
      _rawToInsert["projectDescription"] = this.selectedProjectList[idx].Description;
      _rawToInsert["projectDate"] = consistencyTagSummaryByConfig[currentConfig][0]["SUMMARY_DATE"];

      for (const currentDiscipline of this.settingsInconsistencyReport.disciplineList) {
        const rowByDiscipline = consistencyTagSummaryByConfig[currentConfig].find(item => item.DISCIPLINE === currentDiscipline);
        let QtyConsistency: number = rowByDiscipline? rowByDiscipline["EXT_Y_COUNT"] : 0;
        let QtyAll: number = rowByDiscipline? rowByDiscipline["TOTAL_COUNT"] : 0;
        let QtyToString: string = `${QtyConsistency}/${QtyAll}`;
        let Ratio: number = QtyAll === 0? 0 : Math.floor((QtyConsistency/QtyAll) * 100);
        let RatioColor: string = this.getColorByRatioValue(Ratio);

        _rawToInsert[currentDiscipline + "QtyConsistency"] = QtyConsistency;
        _rawToInsert[currentDiscipline + "QtyAll"] = QtyAll;
        _rawToInsert[currentDiscipline + "QtyToString"] = QtyToString;
        _rawToInsert[currentDiscipline + "Ratio"] = Ratio
        _rawToInsert[currentDiscipline + "RatioColor"] = RatioColor;
      }

      this.consistencyGridData.push(_rawToInsert);
    }
  }

  public getConsistencySeriesItems(): any[] {
    let seriesItems: any[] = [];

    this.selectedProjectList.forEach(projectObject => {
      const idx = this.consistencyGridData.findIndex(raw => raw.projectUID == projectObject.UID);
      if (idx == -1) {
        return;
      }

      const projectDescription = projectObject.Description;
      const chartData: any[] = [];

      this.settingsInconsistencyReport.disciplineList.forEach(discipline => {
        const gridDataRow: any = this.consistencyGridData.find(data => data["projectDescription"] === projectDescription);
        const disciplineItem: any = {
          discipline: discipline,
          value: gridDataRow[`${discipline}Ratio`],
          valueColor: gridDataRow[`${discipline}RatioColor`]
        };

        chartData.push(disciplineItem);
      });

      seriesItems.push({
        projectDescription: projectDescription,
        chartData: chartData
      });
    });

    return seriesItems;
  }

  // Inconsistency Report modal
  public async showConsistencyDetailModal(projectUID: string, discipline: string) {
    this.openConsistencyDialog = true;
    this.consistencyDetails = [];
    this.clientCommunicationService.showLoadingIndicator(true);

    try {
      const result = await firstValueFrom(this.getConsistencyTagDetails(projectUID, discipline));
      if (result) {
        this.consistencyDetails = result;
        this.consistencyDetailsForm = this.formBuilder.group({
          formArray: new FormArray([])
        });
      }
    } catch (error) {
      console.error('Error:', error);
    }

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public getConsistencyTagSummary(): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/ConsistencySummary`;
    return this.httpClient.get<any[]>(url);
  }

  public getConsistencyTagDetails(configUID: string, discipline: string): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/ConsistencyDetails/${configUID}/${discipline}`;
    return this.httpClient.get<any[]>(url);
  }

  public refreshConsistencyData(): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/ConsistencyDataBatchUpdate`;
    return this.httpClient.post<any[]>(url, null);
  }

  // Completeness functions
  public buildGridCompletenessData(): void {
    this.selectedProjectList.forEach(projectObject => {
      const idx = this.configList.findIndex(config => config.ConfigUID == projectObject.UID && config.QuerySelected === true)
      if (idx == -1) {
        return;
      }

      this.completenessGridData.push({
        projectUID: projectObject.UID,
        projectDescription: projectObject.Description,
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

    this.selectedProjectList.forEach(projectObject => {
      const projectDescription = projectObject.Description;
      const chartData: any[] = [];

      this.settingsInconsistencyReport.disciplineList.forEach(discipline => {
        const disciplineItem: any = {
          discipline: discipline,
          value: this.consistencyGridData.find(data => data.projectDescription === projectDescription)?.[`${discipline}Ratio`] || 0,
          valueColor: this.consistencyGridData.find(data => data.projectDescription === projectDescription)?.[`${discipline}RatioColor`] || ""
        };

        chartData.push(disciplineItem);
      });

      seriesItems.push({
        projectDescription: projectDescription,
        chartData: chartData
      });
    });

    return seriesItems;
  }
  // Completeness modal

  /* Model Button Events */
  public closeConsistencyDialog() {
    this.openConsistencyDialog = false;
    this.isConsistencyModalEditMode = false
  }

  public toggleModalEditMode() {
    this.isConsistencyModalEditMode = !this.isConsistencyModalEditMode;
    this.clientCommunicationService.showLoadingIndicator(true);
    if (this.isConsistencyModalEditMode) {
      this.originalConsistencyDetails = [...this.consistencyDetails];
      this.resetForm();
      this.editAllRows();
    } else {
      this.closeAllRows();
      this.consistencyDetails = this.originalConsistencyDetails;
    }
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public async onConsistencyModalSave() {
    if (this.consistencyDetailsForm.invalid) {
      alert('Please correct the errors in the form.');
      return;
    }

    this.clientCommunicationService.showLoadingIndicator(true);
    const updatedRows = this.consistencyDetailsForm.value.formArray.filter((row, index) => {
      if (
        row.IGNORE_YN === this.originalConsistencyDetails[index].IGNORE_YN &&
        row.IGNORE_COMMENT === this.originalConsistencyDetails[index].IGNORE_COMMENT
      ) {
        return false;
      }
      return true;
    }).map(row => ({
      OBID: row._OBID || "",
      NAME: row._NAME || "",
      ARMTagIgnoreInconsistency: row.IGNORE_YN === "Y"? true: false || "",
      ARMTagIgnoreComment: row.IGNORE_COMMENT || ""
    }));

    console.log("Updated rows:", updatedRows);

    if (updatedRows.length > 0) {
      try {
        for (const tagData of updatedRows) {
          const result = await firstValueFrom(this.updateTagIgnore(tagData["OBID"], tagData["ARMTagIgnoreInconsistency"], tagData["ARMTagIgnoreComment"]));
        }
      } catch (error) {
        console.error('Error:', error);
      }
    }
    alert(`${updatedRows.length} tags were updated successfully`);
    this.clientCommunicationService.showLoadingIndicator(false);
    this.isConsistencyModalEditMode = !this.isConsistencyModalEditMode;
    this.closeAllRows();
  }

  get f() { return this.consistencyDetailsForm.controls; }
  get fa() { return this.f["formArray"] as FormArray; }

  private resetForm() {
    // clear form array and create a new form group for each product
    this.fa.clear();
    this.consistencyDetails.forEach((x, i) => {
        this.fa.push(this.createFormGroup(x));
    });
  }

  private createFormGroup(consistencyTagDetails: any = {}) {
    // create a new form group containing controls and validators for a product
    return this.formBuilder.group({
        _OBID: [consistencyTagDetails.OBID],
        _NAME: [consistencyTagDetails.NAME],
        _DISCIPLINE: [consistencyTagDetails.DISCIPLINE],
        _SPID_YN: [consistencyTagDetails.SPID_YN],
        _S3D_YN: [consistencyTagDetails.S3D_YN],
        _EXT_YN: [consistencyTagDetails.EXT_YN],
        IGNORE_YN: [consistencyTagDetails.IGNORE_YN, [Validators.pattern('^[YN]$')]],
        IGNORE_COMMENT: [consistencyTagDetails.IGNORE_COMMENT]
    });
  }

  private editAllRows() {
    // set all rows to edit mode to display form fields
    this.consistencyDetails.forEach((x, i) => {
        this.gridConsistencyDetails.editRow(i, this.fa.controls[i]);
    });
  }

  private closeAllRows() {
    // close all rows to display readonly view of data
    this.consistencyDetails.forEach((x, i) => {
        this.gridConsistencyDetails.closeRow(i);
    });
  }

  public allData(): ExcelExportData {
    const result: ExcelExportData = {
      data: process(this.consistencyDetails, {}).data
    };

    return result;
  }

  // Web APIs
  public getConfigs(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Configs?$orderby=DisplayName&$filter=ParentUID eq 'PL_FGIP' and QuerySelected eq true`;
    return this.httpClient.get(url);
  }

  public getRoles(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Roles`;
    const headers = new HttpHeaders({
      "SPFConfigUID": this.currentCreateConfigUID
    });
    return this.httpClient.get(url, {headers});
  }

  public updateTagIgnore(tagOBID: string, ARMTagIgnoreInconsistencyValue: boolean, ARMTagIgnoreCommentValue: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`;
    const body = {
      "ARMTagIgnoreInconsistency": ARMTagIgnoreInconsistencyValue,
      "ARMTagIgnoreComment": ARMTagIgnoreCommentValue
    };
    const headers = new HttpHeaders({
      "Accept": "application/vnd.intergraph.data+json"
    });
    return this.httpClient.patch(url, body, {headers});
  }
}
