import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { firstValueFrom, Observable, of } from "rxjs";

import { SeriesClickEvent, SeriesLabelsContentArgs, SeriesType } from "@progress/kendo-angular-charts";
import { IntlService } from "@progress/kendo-angular-intl";
import { CompositeFilterDescriptor, filterBy } from '@progress/kendo-data-query';
import { SVGIcon, fileExcelIcon, zoomInIcon, zoomOutIcon } from "@progress/kendo-svg-icons";
import { ExcelExportData } from "@progress/kendo-angular-excel-export";
import { process } from "@progress/kendo-data-query";
import { Router } from "@angular/router";

interface PieData {
  category: string;
  value: number;
  text: string;
}
@Component({
  selector: "app-arm-5d-dashboard",
  templateUrl: "arm-5d-dashboard.component.html",
  styleUrls: ["arm-5d-dashboard.component.css"],
  encapsulation: ViewEncapsulation.None
})
export class ARM5DDashboardComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;

  public configList: any[] = [];
  public currentCreateConfigUID: string = "";

  // Button controls
  public isAdministrator: boolean = false;
  public isExpanded = false;

  // Dropdowns
  public selectedDisciplineValue: string = "Civil";
  public selectedChartTypeValue: SeriesType = "pie";
  public disciplineList: Array<string> = [];

  // Etc
  public selectedCategory: string = "";

  // Chart
  public chart5DObjectTitle: string = '';
  public chartData: PieData[] = [];

  // Grid: 5D Object Cost Summary
  public gridDataCostSummary: any[] = [];
  public costSummaryTitleByDiscipline: string = "";
  public costDataTitleByDiscipline: string = "";

  // Grid: 5D Object
  public gridData5DObject: any[] = [];
  public gridData5DObjectFiltered: any[] = [];
  public filter5DObject: CompositeFilterDescriptor = { logic: "and", filters: [] };
  public columnItemsFor5D: any[] = [];

  // Grid: Tags
  public gridDataTag: any[] = [];
  public gridDataTagFiltered: any[] = [];
  public filterTag: CompositeFilterDescriptor = { logic: "and", filters: [] };

  // SVG Icons
  public fileExcelIcon: SVGIcon = fileExcelIcon;
  public zoomInIcon: SVGIcon = zoomInIcon;
  public zoomOutIcon: SVGIcon = zoomOutIcon;

  // CONSTANTS
  public KENDO_BOOTSTRAP_CHART_COLORS: string[] = ['#0c64e4','#6f42c1','#20c997','#198754','#dc3545','#ffc107','#3d8bfd','#8c68cd','#79dfc1','#479F76','#e35d6a','#ffcd39','#084298','#4e2f89','#13795b','#0F5132','#9a2530','#b38705','#86b6fe','#b9a3e1','#c1f0e2','#8cc3aa','#f1aeb5','#ffe083','#052c65','#36215f','#0d503c','#0A3622','#6e1b23','#806104'];

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient,
    private intl: IntlService,
    private router: Router
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
    this.disciplineList = this.settingsService.settings.discipline5DObject["discipline5DObjectList"];
    this.labelContent = this.labelContent.bind(this);
    this.all5DObjectData = this.all5DObjectData.bind(this);
    this.allTagData = this.allTagData.bind(this);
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

    // initial value
    this.selectedDisciplineChange("Civil");
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public selectedDisciplineChange(value: any): void {
    this.selectedCategory = "";
    if("Civil" == value){
      this.loadColumnSetsAndColumItems("ARM5DCivil");
    }
    else if("Steel Structure" == value){
      this.loadColumnSetsAndColumItems("ARM5DSteelStructure");
    }
    else if("Mechanical" == value){
      this.loadColumnSetsAndColumItems("ARM5DMechanical");
    }
    else if("Piping" == value){
      this.loadColumnSetsAndColumItems("ARM5DPiping");
    }

    this.bind5DObjectDataToChartAndGrid();
  }

  public labelContent(args: SeriesLabelsContentArgs): string {
    return `${args.dataItem.category} : ${args.dataItem.text} (${this.intl.formatNumber(args.dataItem.value, "p2")})`;
  }

  public onChartItemClick(event: SeriesClickEvent) {
    this.selectedCategory = event.category;
    this.applyFilterTo5DObjectGridByCategory(this.selectedCategory);
    this.applyFilterToTagGridByCategory(this.selectedCategory);
  }

  public clearFilter5DObject() {
    this.filter5DObject = { logic: "and", filters: [] };
    this.filterChange5DObject(this.filter5DObject);
  }

  public clearFilterTag() {
    this.filterTag = { logic: "and", filters: [] };
    this.filterChangeTag(this.filterTag);
  }

  public filterChange5DObject(filter: CompositeFilterDescriptor): void {
    this.gridData5DObjectFiltered = filterBy(this.gridData5DObject, filter);
  }

  public filterChangeTag(filter: CompositeFilterDescriptor): void {
    this.gridDataTagFiltered = filterBy(this.gridDataTag, filter);
  }

  public applyFilterTo5DObjectGridByCategory(category: string) {
    this.clearFilter5DObject();

    let categoryPropertyDefName: string = "";

    if(this.selectedDisciplineValue == "Civil"){
      categoryPropertyDefName = "ARM5DObjCivilCategories"
    }
    else if(this.selectedDisciplineValue == "Steel Structure"){
      categoryPropertyDefName = "ARM5DObjSteelStructureCategories"
    }
    else if(this.selectedDisciplineValue == "Mechanical"){
      categoryPropertyDefName = "ARM5DObjMechanicalCategories"
    }
    else if(this.selectedDisciplineValue == "Piping"){
      categoryPropertyDefName = "ARM5DObjPipingCategories"
    }

    this.filter5DObject = {
      logic: "and",
      filters: [
        {
          field: categoryPropertyDefName,
          operator: "eq",
          value: category
        }
      ]
    };
    this.filterChange5DObject(this.filter5DObject);
  }

  public applyFilterToTagGridByCategory(category: string) {
    this.clearFilterTag();

    this.filterTag = {
      logic: "and",
      filters: [
        {
          field: "ARM5DCATEGORIES",
          operator: "eq",
          value: category
        }
      ]
    };
    this.filterChangeTag(this.filterTag);
  }

  public setCurrentConfigAndParentConfig(): void {
    const createScopeSelected: any = this.configList.find(x => x.CreateSelected == true);

    if (createScopeSelected) {
      this.currentCreateConfigUID =  createScopeSelected.ConfigUID;
    }
  }

  public loadColumnSetsAndColumItems(columnSetName: string): void {
    this.getColumnSet(columnSetName).subscribe(
      (response) => {
        if (response || response["value"] || response["value"][0]) {
          const columnSetOBID: string = response["value"][0]["Id"].toString();
          this.getSPFColumnSetColumnItem12(columnSetOBID).subscribe(
            (response) => {
              if (response || response["value"] || response["value"][0]) {

                this.columnItemsFor5D = response["value"];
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
  }

  public async bind5DObjectDataToChartAndGrid(): Promise<void> {
    this.clientCommunicationService.showLoadingIndicator(true);

    // Chart
    this.loadChartDataByCustomAPI();

    // 5D object grid
    this.clearFilter5DObject();
    (await
      this.get5DObjectDataByCustomAPI("")).subscribe(
      (response) => {
        this.gridData5DObject = response;
        this.gridData5DObjectFiltered = response;
      },
      (error) => {
        console.error('Error:', error);
      }
    );

    // Tag grid
    this.clearFilterTag();
    (await
      this.getTagDataByCustomAPI("")).subscribe(
      (response) => {
        this.gridDataTag = response;
        this.gridDataTagFiltered = response;
      },
      (error) => {
        console.error('Error:', error);
      }
    );

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public async loadChartDataByCustomAPI() {
    try {
      const result = await firstValueFrom(await this.getChartDataByCustomAPI());
      if (result) {
        this.gridDataCostSummary = result.map(item => ({
          ...item,
          TEXT: Number(item.TEXT)
        }));

        this.chartData = result.map(chart => {
          const { CATEGORY: category, VALUE: value, TEXT: text } = chart;
          return { category, value, text };
        });

        this.chart5DObjectTitle = `${this.selectedDisciplineValue} (5D) by Category`;
        this.costSummaryTitleByDiscipline = `${this.selectedDisciplineValue} Cost Summary by Category (USD)`;
        this.costDataTitleByDiscipline = `${this.selectedDisciplineValue} Detailed Data`;
      }
    } catch (error) {
      console.error('Error:', error);
    }
  }

  public all5DObjectData(): ExcelExportData {
    this.clientCommunicationService.showLoadingIndicator(true);
    const result: ExcelExportData = {
      data: process(this.gridData5DObjectFiltered, {}).data
    };
    this.clientCommunicationService.showLoadingIndicator(false);

    return result;
  }

  public async allTagData() {
    this.clientCommunicationService.showLoadingIndicator(true);
    const result: ExcelExportData = {
      data: process(this.gridDataTagFiltered, {}).data
    };
    this.clientCommunicationService.showLoadingIndicator(false);
    return result;
  }

  public refresh5DObjectData() {
    if (this.selectedDisciplineValue){
      const userConfirmed = window.confirm('Updating the Selected Discipline 5D Object data will take about a minute. Do you want to continue?');

      if (userConfirmed) {
        this.clientCommunicationService.showLoadingIndicator(true);
        this.refresh5DObjectDataCustomAPI().subscribe({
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
    } else{
      alert("Please, select [Discipline].");
    }
  }

  public reset() {
    const currentUrl = this.router.url;
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigateByUrl(currentUrl);
    });
  }

  public getColorByCategory(category: string): string {
    const idx = this.gridDataCostSummary.findIndex(item => item.CATEGORY === category);
    const colorIdx = idx % this.KENDO_BOOTSTRAP_CHART_COLORS.length;
    return this.KENDO_BOOTSTRAP_CHART_COLORS[colorIdx] || '#000000';
  }

  public toggleExpand() {
    this.isExpanded = !this.isExpanded;
  }

  public getCostSum(field: string): number {
    return this.gridDataCostSummary.reduce((acc, item) => acc + (item[field] || 0), 0);
  }

  public rowCallback = (context: { dataItem: any, index: number }) => {
    return context.dataItem.CATEGORY === this.selectedCategory ? 'highlighted-row' : '';
  }

  /* OOTB APIs */
  public getConfigs(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Configs`;
    return this.httpClient.get(url);
  }

  public getRoles(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Roles`;
    const headers = new HttpHeaders({
      "SPFConfigUID": this.currentCreateConfigUID
    });
    return this.httpClient.get(url, {headers});
  }

  public getColumnSet(columnSetName: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/ColumnSets?$filter=Name eq '${columnSetName}'&$top=1000`;
    return this.httpClient.get(url);
  }

  public getSPFColumnSetColumnItem12(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${columnSetOBID}')/SPFColumnSetColumnItem_12?$top=1000&$orderby=OrderValue`;
    return this.httpClient.get(url);
  }

  /* Custom APIs */
  public async getTagDataByCustomAPI(category: String): Promise<Observable<any[]>> {
    const url = `${this.settingsService.settings.customApiUrl}/TagDetails?config=${this.currentCreateConfigUID}&discipline=${this.selectedDisciplineValue}&category=${category}`;
    return this.httpClient.get<any[]>(url);
  }

  public refresh5DObjectDataCustomAPI(): Observable<any[]> {
    let callAPITypeName = "";
    if ("Civil" == this.selectedDisciplineValue) {
      callAPITypeName = "Civil5DDataBatchUpdate";
    }
    else if ("Steel Structure" == this.selectedDisciplineValue) {
      callAPITypeName = "SteelStructure5DDataBatchUpdate";
    }
    else if ("Mechanical" == this.selectedDisciplineValue) {
      callAPITypeName = "Mechanical5DDataBatchUpdate";
    }
    else if ("Piping" == this.selectedDisciplineValue) {
      callAPITypeName = "Piping5DDataBatchUpdate";
    }

    const url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}/public?config=${this.currentCreateConfigUID}`;
    return this.httpClient.post<any[]>(url, null);
  }

  public async getChartDataByCustomAPI(): Promise<Observable<any[]>> {
    let callAPITypeName = "";
    if ("Civil" == this.selectedDisciplineValue) {
      callAPITypeName = "Civil5DDetails";
    }
    else if ("Steel Structure" == this.selectedDisciplineValue) {
      callAPITypeName = "SteelStructure5DDetails";
    }
    else if ("Mechanical" == this.selectedDisciplineValue) {
      callAPITypeName = "Mechanical5DDetails";
    }
    else if ("Piping" == this.selectedDisciplineValue) {
      callAPITypeName = "Piping5DDetails";
    }
    const url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}/chart?config=${this.currentCreateConfigUID}&discipline=${this.selectedDisciplineValue}`;
    return this.httpClient.get<any[]>(url);
  }

  public async get5DObjectDataByCustomAPI(category: String): Promise<Observable<any[]>> {
    let callAPITypeName = "";
    if ("Civil" == this.selectedDisciplineValue) {
      callAPITypeName = "Civil5DDetails";
    }
    else if ("Steel Structure" == this.selectedDisciplineValue) {
      callAPITypeName = "SteelStructure5DDetails";
    }
    else if ("Mechanical" == this.selectedDisciplineValue) {
      callAPITypeName = "Mechanical5DDetails";
    }
    else if ("Piping" == this.selectedDisciplineValue) {
      callAPITypeName = "Piping5DDetails";
    }

    let url = '';
    if (0 == category.length) {
      url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}?config=${this.currentCreateConfigUID}`;
    } else {
      url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}/${this.currentCreateConfigUID}/${category}`;
    }

    return this.httpClient.get<any[]>(url);
  }
}
