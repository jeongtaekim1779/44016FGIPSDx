import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation, ViewChild } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom } from "rxjs";
import { SeriesLabels } from "@progress/kendo-angular-charts";
import { SVGIcon, fileExcelIcon, cancelIcon, pencilIcon, saveIcon, checkIcon} from "@progress/kendo-svg-icons";

import { GridClipboardItem, GridComponent, GridDataResult, PageChangeEvent } from "@progress/kendo-angular-grid";
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { CompositeFilterDescriptor, filterBy, process } from "@progress/kendo-data-query";
import { ExcelExportData } from "@progress/kendo-angular-excel-export";
import { Router } from '@angular/router';
interface ColumnSetting {
  field: string;
  title: string;
  format?: string;
  editable?: boolean;
  headerClass?: string;
  class?: string;
  width: number;
  type: "text";
}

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
  public checkIcon: SVGIcon = checkIcon;

  public settingsInconsistencyReport: any;

  private configList: any[]= [];
  public selectedProjectList: any[] = [];
  public currentCreateConfigUID: string = "";

  public consistencySummary: any[] = [];
  public consistencyGridData: any[] = [];
  public consistencyDetails: GridDataResult;
  public consistencyChartData: any[] = [];
  public originalConsistencyDetails: any[] = [];
  public consistencyDetailsForm: FormGroup;
  public consistencyColumns: ColumnSetting[];
  public consistencyOriginalColumns: ColumnSetting[];
  public openConsistencyDialog: boolean = false;
  public consistencyDetailsFilter: CompositeFilterDescriptor = {
    logic: "and",
    filters: []
  };
  public consistencyDetailsSkip = 0;

  public completenessAlreadyLoaded: boolean = false;

  public completenessSummary: any[] = [];
  public completenessGridData: any[] = [];
  public completenessDetails: any[] = [];
  public completenessChartData: any[] = [];
  public completenessMandatoryTagPropertyList: any[] = [];
  public completenessColumns: ColumnSetting[];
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

  public refreshConsistencyReportData() {
    const userConfirmed = window.confirm('Updating the report data will take about a minute. Do you want to continue?');

    if (userConfirmed) {
      this.clientCommunicationService.showLoadingIndicator(true);
      this.refreshConsistencyData().subscribe({
        next: (response) => {
          alert("The request was completed successfully. Click OK to refresh the current screen.");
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

  public refreshCompletenessReportData() {
    const userConfirmed = window.confirm('Updating the report data will take about a minute. Do you want to continue?');

    if (userConfirmed) {
      this.clientCommunicationService.showLoadingIndicator(true);
      this.refreshCompletenessData().subscribe({
        next: (response) => {
          alert("The request was completed successfully. Click OK to refresh the current screen.");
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
    this.clientCommunicationService.showLoadingIndicator(true);
    this.setConsistencyOriginalColumns();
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

    // by default, load inconsistency data
    this.buildGridConsistencyData();
    this.consistencyChartData = this.getConsistencySeriesItems();
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  private setConsistencyOriginalColumns(): void {
    this.consistencyOriginalColumns = [
      {
        field: "NAME",
        title: "Item Tag",
        width: 250,
        headerClass: "tag-grid-header-nocolor",
        class: "grid-project-cell",
        type: "text"
      },
      {
        field: "DISCIPLINE",
        title: "Discipline",
        width: 150,
        headerClass: "tag-grid-header-nocolor",
        class: "grid-cell",
        type: "text"
      },
      {
        field: "SPID_YN",
        title: "SPPID",
        width: 100,
        headerClass: "tag-grid-header",
        class: "grid-cell",
        type: "text"
      },
      {
        field: "S3D_YN",
        title: "SP3D",
        width: 100,
        headerClass: "tag-grid-header",
        class: "grid-cell",
        type: "text"
      },
      {
        field: "EXT_YN",
        title: "EXT_YN",
        width: 100,
        headerClass: "tag-grid-header",
        class: "grid-cell",
        type: "text"
      },
      {
        field: "IGNORE_YN",
        title: "Ignore",
        width: 100,
        headerClass: "tag-grid-header",
        class: "grid-cell",
        type: "text",
        editable: true
      },
      {
        field: "IGNORE_COMMENT",
        title: "Comment",
        width: 250,
        headerClass: "tag-grid-header-nocolor",
        class: "grid-cell",
        type: "text",
        editable: true
      },
    ];
  }

  public async loadAndBindCompletenessData() {
    // get completeness summary
    try {
      const result = await firstValueFrom(this.getCompletenessTagSummary());
      if (result) {
        this.completenessSummary = result;
      }
    } catch (error) {
      console.error('Error:', error);
    }

    // get completeness mandatory tag property
    try {
      const result = await firstValueFrom(this.getCompletenessTagProperty());
      if (result) {
        this.completenessMandatoryTagPropertyList = result;
      }
    } catch (error) {
      console.error('Error:', error);
    }

    this.clientCommunicationService.showLoadingIndicator(true);
    this.buildGridCompletenessData();
    this.completenessChartData = this.getCompletenessSeriesItems();
    this.clientCommunicationService.showLoadingIndicator(false);

    this.completenessAlreadyLoaded = true;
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
  public buildGridConsistencyData(): void {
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
    this.consistencyColumns = [];
    this.consistencyDetailsFilter = {
      logic: "and",
      filters: []
    };
    this.consistencyDetailsSkip = 0;
    this.clientCommunicationService.showLoadingIndicator(true);

    try {
      const result = await firstValueFrom(this.getConsistencyTagDetails(projectUID, discipline));
      if (result) {
        this.originalConsistencyDetails = result;
        this.consistencyDetails = {
          data: result.slice(this.consistencyDetailsSkip, this.consistencyDetailsSkip + 500),
          total: result.length,
        };
        this.consistencyDetailsForm = this.formBuilder.group({
          formArray: new FormArray([])
        });
      }
    } catch (error) {
      console.error('Error:', error);
    }

    const ignoreSPIDDisciplineList: string[] = this.settingsInconsistencyReport.ignoreSPIDDisciplineList;

    if (ignoreSPIDDisciplineList.includes(discipline)) {
      this.consistencyColumns = this.consistencyOriginalColumns.filter(x => x.field != "SPID_YN");
    } else {
      this.consistencyColumns = this.consistencyOriginalColumns;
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

  public getCompletenessTagSummary(): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/CompletenessSummary`;
    return this.httpClient.get<any[]>(url);
  }

  public getCompletenessTagDetails(configUID: string, discipline: string): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/CompletenessDetails/${configUID}/${discipline}`;
    return this.httpClient.get<any[]>(url);
  }

  public getCompletenessTagProperty(): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/CompletenessProperty?mandatory=Y`;
    return this.httpClient.get<any[]>(url);
  }

  public refreshCompletenessData(): Observable<any[]> {
    const url = `${this.settingsService.settings.customApiUrl}/CompletenessDataBatchUpdate`;
    return this.httpClient.post<any[]>(url, null);
  }

  // Completeness functions
  public buildGridCompletenessData(): void {
    const completenessSummaryByConfig = this.completenessSummary.reduce((acc, item) => {
      if (!acc[item.CONFIG]) {
        acc[item.CONFIG] = [];
      }
      acc[item.CONFIG].push(item);
      return acc;
    }, {} as Record<string, any[]>);

    for (const currentConfig in completenessSummaryByConfig) {
      const idx = this.selectedProjectList.findIndex(config => config.UID == currentConfig);
      if (idx == -1) {
        continue;
      }

      let _rawToInsert: any = {};
      _rawToInsert["projectUID"] = this.selectedProjectList[idx].UID;
      _rawToInsert["projectDescription"] = this.selectedProjectList[idx].Description;
      _rawToInsert["projectDate"] = completenessSummaryByConfig[currentConfig][0]["SUMMARY_DATE"];

      for (const currentDiscipline of this.settingsInconsistencyReport.disciplineList) {
        const rowByDisciplines = completenessSummaryByConfig[currentConfig].filter(item => item.DISCIPLINE === currentDiscipline);
        let QtyCompleteness: number = rowByDisciplines?
          rowByDisciplines.map(item => item.COMPLETENESS_COUNT).reduce((sum, COMPLETENESS_COUNT) => sum + COMPLETENESS_COUNT, 0) : 0;
        let QtyAll: number = rowByDisciplines?
          rowByDisciplines.map(item => item.TOTAL_COUNT).reduce((sum, TOTAL_COUNT) => sum + TOTAL_COUNT, 0) : 0;
        let QtyToString: string = `${QtyCompleteness}/${QtyAll}`;
        let Ratio: number = QtyAll === 0? 0 : Math.floor((QtyCompleteness/QtyAll) * 100);
        let RatioColor: string = this.getColorByRatioValue(Ratio);

        _rawToInsert[currentDiscipline + "QtyCompleteness"] = QtyCompleteness;
        _rawToInsert[currentDiscipline + "QtyAll"] = QtyAll;
        _rawToInsert[currentDiscipline + "QtyToString"] = QtyToString;
        _rawToInsert[currentDiscipline + "Ratio"] = Ratio
        _rawToInsert[currentDiscipline + "RatioColor"] = RatioColor;
      }

      this.completenessGridData.push(_rawToInsert);
    }
  }

  public getCompletenessSeriesItems(): any[] {
    let seriesItems: any[] = [];

    this.selectedProjectList.forEach(projectObject => {
      const idx = this.completenessGridData.findIndex(raw => raw.projectUID == projectObject.UID);
      if (idx == -1) {
        return;
      }

      const projectDescription = projectObject.Description;
      const chartData: any[] = [];

      this.settingsInconsistencyReport.disciplineList.forEach(discipline => {
        const gridDataRow: any = this.completenessGridData.find(data => data["projectDescription"] === projectDescription);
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

  // Completeness modal
  public async showCompletenessDetailModal(projectUID: string, discipline: string) {
    this.openCompletenessDialog = true;
    this.completenessDetails = [];
    this.completenessColumns = [];
    this.clientCommunicationService.showLoadingIndicator(true);

    try {
      const result = await firstValueFrom(this.getCompletenessTagDetails(projectUID, discipline));
      if (result) {
        const _completenessTagDetails = result;
        if (_completenessTagDetails.length > 0) {
          const _result: any[] = [];
          const uniqueClassList: string[] = [
            ...new Set(_completenessTagDetails.map(item => item.CLASS_NAME))
          ];

          let uniqueMandatoryPropertyList: any[] = [];
          for (const tagClass of uniqueClassList) {
            for (const item of this.completenessMandatoryTagPropertyList) {
              if (item.CLASS_NAME === tagClass || item.CLASS_NAME === "") {
                uniqueMandatoryPropertyList.push(item);
              }
            }
          }

          for (const index in _completenessTagDetails) {
            const item = _completenessTagDetails[index];

            let entry = _result.find(e => e.NAME === item.NAME);
            if (!entry) {
              entry = { NAME: item.NAME, DISCIPLINE: item.DISCIPLINE, CLASS_NAME: item.CLASS_NAME };
              _result.push(entry);
            }

            entry[item.PROPERTY_UID] = item.PROPERTY_VALUE;
          }

          for (const entry of _result) {
            const uniquePropsByClass = uniqueMandatoryPropertyList.filter(item => item.CLASS_NAME === entry.CLASS_NAME || item.CLASS_NAME === "");

            for (const prop of uniqueMandatoryPropertyList) {
              entry[prop.PROPERTY_DISPLAYNAME] = uniquePropsByClass.some(p => p.PROPERTY_UID === prop.PROPERTY_UID) ? entry[prop.PROPERTY_UID] || "" : "N/A";
            }
          }

          this.completenessDetails = _result;

          if (this.completenessDetails.length > 0) {
            const keys = Object.keys(this.completenessDetails[0]);

            this.completenessColumns = keys.map(key => {
              let _title = key;
              let _width = 150;
              let _headerClass = "";
              let _class = "";

              switch (key) {
                case "NAME":
                  _title = "Item Tag";
                  _width = 250;
                  _headerClass = "tag-grid-header";
                  _class = "grid-project-cell";
                  break;
                case "DISCIPLINE":
                  _title = "Discipline";
                  _width = 150;
                  _headerClass = "tag-grid-header";
                  break;
                case "CLASS_NAME":
                  _title = "CFIHOS Tag Classification";
                  _width = 200;
                  _headerClass = "tag-grid-header";
                  break;
                default:
                  _title = key;
                  _width = 120;
              }

              return {
                field: key,
                title: _title,
                width: _width,
                headerClass: _headerClass || "tag-grid-header-nocolor",
                class: _class || "grid-cell",
                type: "text"
              };
            });
          }
        }
      }
    } catch (error) {
      console.error('Error:', error);
    }

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public closeCompletenessDialog() {
    this.openCompletenessDialog = false;
  }

  /* Model Button Events */
  public closeConsistencyDialog() {
    this.openConsistencyDialog = false;
    this.isConsistencyModalEditMode = false
  }

  public toggleModalEditMode() {
    this.isConsistencyModalEditMode = !this.isConsistencyModalEditMode;
    this.clientCommunicationService.showLoadingIndicator(true);
    if (this.isConsistencyModalEditMode) {
      // this.originalConsistencyDetails = [...this.consistencyDetails.data];
      this.consistencyDetailsForm = this.formBuilder.group({
        formArray: new FormArray([])
      });
      this.resetForm();
      this.editAllRows();
    } else {
      this.closeAllRows();
      this.consistencyDetails.data = this.originalConsistencyDetails.slice(this.consistencyDetailsSkip, this.consistencyDetailsSkip + 500);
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
    this.consistencyDetails.data.forEach((x, i) => {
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
    this.consistencyDetails.data.forEach((x, i) => {
        this.gridConsistencyDetails.editRow(i, this.fa.controls[i]);
    });
  }

  private closeAllRows() {
    // close all rows to display readonly view of data
    this.consistencyDetails.data.forEach((x, i) => {
        this.gridConsistencyDetails.closeRow(i);
    });
  }

  public allData(): ExcelExportData {
    this.clientCommunicationService.showLoadingIndicator(true);
    let dataToExport = [];
    if (this.selectedFeatureIdx == 0) {
      dataToExport = this.originalConsistencyDetails;
    } else {
      dataToExport = this.completenessDetails;
    }

    const result: ExcelExportData = {
      data: process(dataToExport, {}).data
    };
    this.clientCommunicationService.showLoadingIndicator(false);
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

  public consistencyDetailsFilterChange(filter: CompositeFilterDescriptor): void {
    this.consistencyDetailsFilter = filter;
    this.consistencyDetails.data = filterBy(this.originalConsistencyDetails, this.consistencyDetailsFilter).slice(this.consistencyDetailsSkip, this.consistencyDetailsSkip + 500);
    this.consistencyDetailsForm = this.formBuilder.group({
      formArray: new FormArray([])
    });

    this.isConsistencyModalEditMode = false;
    this.closeAllRows();
  }

  public consistencyDetailsPageChange(event: PageChangeEvent): void {
    this.consistencyDetailsSkip = event.skip;
    this.consistencyDetails.data = filterBy(this.originalConsistencyDetails, this.consistencyDetailsFilter).slice(this.consistencyDetailsSkip, this.consistencyDetailsSkip + 500);
    this.consistencyDetailsForm = this.formBuilder.group({
      formArray: new FormArray([])
    });
  }
}
