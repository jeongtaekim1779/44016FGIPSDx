import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { firstValueFrom, Observable, of } from "rxjs";

import { SelectEvent } from "@progress/kendo-angular-layout";
import { LegendItemClickEvent, PlotAreaClickEvent, SeriesClickEvent, SeriesLabelsContentArgs } from "@progress/kendo-angular-charts";
import { IntlService } from "@progress/kendo-angular-intl";
import { CompositeFilterDescriptor, FilterDescriptor, GroupDescriptor, filterBy, groupBy } from '@progress/kendo-data-query';
import { SVGIcon, chevronDoubleUpIcon, fileExcelIcon, questionCircleIcon } from "@progress/kendo-svg-icons";
import { NotificationService } from "@progress/kendo-angular-notification";
import { GridDataResult, PageChangeEvent, PagerPosition, PagerType } from "@progress/kendo-angular-grid";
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

  //#region variables
  public isAdministrator: boolean = false;

  public _5DObjectList: GridDataResult;
  public _TagList: GridDataResult;

  public type: PagerType = "input";
  public buttonCount = 10;
  public info = true;
  public previousNext = true;
  public position: PagerPosition = "bottom";

  public pageSize = 100;
  public skip = 0;


  public discipline: string;
  public settingsDiscipline5DObject: any;
  public disciplineList: Array<string> = [];

  public configList: any[] = [];
  public currentCreateConfigUID: string = "";

  public columnItemsFor5D: any[] = [];

  public tab5DObjectTitle: string = '';
  public chart5DObjectTitle: string = '';
  public _5DObjects: any[];
  public _5DObjectsFiltered: any[];

  public _Tags: any[];
  public tagNameList: any[];

  public chartCategoryData: any[];

  public pieDataTemp: PieData[] = [];
  public pieData = [];

  public distinctCategories: string[];
  public distinctTotalCost: string[];

  public totalCost: number;
  public calTotalCost: number;

  public filter: CompositeFilterDescriptor = {
    logic: "and",
    filters: [],
  };

  public fileExcelIcon: SVGIcon = fileExcelIcon;
  //#endregion

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient,
    private intl: IntlService,
    private notificationService: NotificationService,
    private router: Router
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
    //Get Discipline5DObject
    this.settingsDiscipline5DObject = this.settingsService.settings.discipline5DObject;
    this.disciplineList = this.settingsDiscipline5DObject["discipline5DObjectList"];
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
        //console.log("this.configList ===> ", this.configList);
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

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  //#region Event Start

  public selectionChange(value: any): void {
    console.log("selectionChange ===> ", value);

    this.tab5DObjectTitle = value;
    this.discipline = value;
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
    //this.search5DObjectsByCustomAPI();
    this.progressTest();

    //#region OLD
    // this.resetFilters();
    // this.tab5DObjectTitle = value;
    // this.discipline = value;
    // if("Civil" == value){
    //   this.loadColumnSetsAndColumItems("ARM5DCivil");
    //   this.search5DObjects();
    // }
    // else if("Steel Structure" == value){
    //   this.loadColumnSetsAndColumItems("ARM5DSteelStructure");
    //   this.search5DObjects();
    // }
    // else if("Mechanical" == value){
    //   this.loadColumnSetsAndColumItems("ARM5DMechanical");
    //   this.search5DObjects();
    // }
    // else if("Piping" == value){
    //   this.loadColumnSetsAndColumItems("ARM5DPiping");
    //   this.search5DObjects();
    // }
    //#endreigon OLD
  }

  public labelContent(args: SeriesLabelsContentArgs): string {
    // return `${args.dataItem.category}  ${this.intl.formatNumber(args.dataItem.value, "p2")} : ${args.dataItem.text}`;
    return `${args.dataItem.category} : ${args.dataItem.text} (${this.intl.formatNumber(args.dataItem.value, "p2")})`;
  }

  public onSeriesClick(event: SeriesClickEvent) {
    const category = event.category;
    // const value = event.value;
    // Perform actions based on the clicked segment
    //console.log(`Clicked on category: ${category}, value: ${value}`);

    let field = "";
    if(this.discipline == "Civil"){
      field = "ARM5DObjCivilCategories"
    }
    else if(this.discipline == "Steel Structure"){
      field = "ARM5DObjSteelStructureCategories"
    }
    else if(this.discipline == "Mechanical"){
      field = "ARM5DObjMechanicalCategories"
    }
    else if(this.discipline == "Piping"){
      field = "ARM5DObjPipingCategories"
    }

    this.resetFilters();
    const nameFilter: FilterDescriptor = {
      field: field,
      operator: "contains",
      value: category
    };
    this.filter.filters.push(nameFilter);
    this.filterChange(this.filter);

    this.showNotification(`Filter done by [ ${event.category} ].`);
  }

  public onTabSelect(e: SelectEvent): void {
    //console.log(e);
    this.showNotification(`Tab selected by [ ${e.title} ].`);
  }

  public onChartItemClick(event: SeriesClickEvent) {
    const category = event.category;
    this.get5DObjectsAndTagsByChartCategory(category);
    this.showNotification(`Filter done by [ ${event.category} ].`);
  }
  //#endregion Event End


  //#region Method Start

  public showNotification(msg: string): void {
    this.notificationService.show({
      content: msg,
      hideAfter: 600,
      position: { horizontal: "center", vertical: "top" },
      animation: { type: "fade", duration: 1000 },
      type: { style: "success", icon: true },
    });
  }

  private getDistinctCategories(): void {
    let categories = [];

    if("Civil" == this.discipline){
      categories = this._5DObjects.map(obj => obj['ARM5DObjCivilCategories']);
    }
    else if("Steel Structure" == this.discipline){
      categories = this._5DObjects.map(obj => obj['ARM5DObjSteelStructureCategories']);
    }
    else if("Mechanical" == this.discipline){
      categories = this._5DObjects.map(obj => obj['ARM5DObjMechanicalCategories']);
    }
    else if("Piping" == this.discipline){
      categories = this._5DObjects.map(obj => obj['ARM5DObjPipingCategories']);
    }

    //const categories = this._5DObjects.map(obj => obj['ARM5DObjCivilCategories']);
    this.distinctCategories = Array.from(new Set(categories));
  }

  private calculateTotalCost(): void {
    if("Civil" == this.discipline){
      this.totalCost = this._5DObjects.reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjCivilTotalCost']), 0);
    }
    else if("Steel Structure" == this.discipline){
      this.totalCost = this._5DObjects.reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjSteelStructureTotalCost']), 0);
    }
    else if("Mechanical" == this.discipline){
      this.totalCost = this._5DObjects.reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjMechanicalTotalCost']), 0);
    }
    else if("Piping" == this.discipline){
      this.totalCost = this._5DObjects.reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjPipingTotalCost']), 0);
    }
  }

  private calculateSumCostByCategories(category: string): void {
    if("Civil" == this.discipline){
      this.calTotalCost = this._5DObjects
      .filter(obj => obj['ARM5DObjCivilCategories'] === category) // Filter by 'category'
      .reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjCivilTotalCost']), 0); // Sum the costs
    }
    else if("Steel Structure" == this.discipline){
      this.calTotalCost = this._5DObjects
      .filter(obj => obj['ARM5DObjSteelStructureCategories'] === category) // Filter by 'category'
      .reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjSteelStructureTotalCost']), 0); // Sum the costs
    }
    else if("Mechanical" == this.discipline){
      this.calTotalCost = this._5DObjects
      .filter(obj => obj['ARM5DObjMechanicalCategories'] === category) // Filter by 'category'
      .reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjMechanicalTotalCost']), 0); // Sum the costs
    }
    else if("Piping" == this.discipline){
      this.calTotalCost = this._5DObjects
      .filter(obj => obj['ARM5DObjPipingCategories'] === category) // Filter by 'category'
      .reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjPipingTotalCost']), 0); // Sum the costs
    }
  }

  private convertStringToNumber(value: string): number {
    const cleanedStr = value.replace(/,/g, "");
    const num = Number(cleanedStr);
    return isNaN(num) ? 0 : num;
  }

  public resetFilters() {
    this.filter = {
      logic: "and",
      filters: []
    };

    this.filterChange(this.filter);
  }

  public filterChange(filter: CompositeFilterDescriptor): void {
    this.filter = filter;
    //console.log("this._5DObjects ===> ", this._5DObjects);
    //console.log("filterBy(this._5DObjectsFiltered, this.filter) ===> ", filterBy(this._5DObjectsFiltered, this.filter));
    if(this._5DObjectsFiltered == undefined)
      return;

    this._5DObjects = filterBy(this._5DObjectsFiltered, this.filter);
    //Set Filtered Tag List to Grid
    this.setTagsToGrid();
  }

  public setCurrentConfigAndParentConfig(): void {
    const createScopeSelected: any = this.configList.find(x => x.CreateSelected == true);

    if (createScopeSelected) {
      this.currentCreateConfigUID =  createScopeSelected.ConfigUID;
      //console.log("this.currentCreateConfigUID ===> ", this.currentCreateConfigUID);
    }
  }

  public loadColumnSetsAndColumItems(columnSetName: string): void {
    // this.clientCommunicationService.showLoadingIndicator(true);
    this.getColumnSet(columnSetName).subscribe(
      (response) => {
        if (response || response["value"] || response["value"][0]) {
          const columnSetOBID: string = response["value"][0]["Id"].toString();
          this.getSPFColumnSetColumnItem12(columnSetOBID).subscribe(
            (response) => {
              if (response || response["value"] || response["value"][0]) {

                this.columnItemsFor5D = response["value"];
                console.log('this.columnItemsFor5D === > ', this.columnItemsFor5D);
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

  public setTagsToGrid() {
    //Set Tags to Grid
    let tagListFrom5DObjects: any[] = [];
    if("Civil" == this.discipline){
      tagListFrom5DObjects = this._5DObjects.map(item => item.ARM5DCivilFDWTag_12);
    }
    else if("Steel Structure" == this.discipline){
      tagListFrom5DObjects = this._5DObjects.map(item => item.ARM5DSteelStructureFDWTag_12);
    }
    else if("Mechanical" == this.discipline){
      tagListFrom5DObjects = this._5DObjects.map(item => item.ARM5DMechanicalFDWTag_12);
    }
    else if("Piping" == this.discipline){
      tagListFrom5DObjects = this._5DObjects.map(item => item.ARM5DPipingFDWTag_12);
    }
    //console.log('tagListFrom5DObjects ===> ', tagListFrom5DObjects);
    const tagsBy5DObjectsRels = tagListFrom5DObjects.map(subArray => subArray[0]);
    //console.log("tagsBy5DObjectsRels ===> ", tagsBy5DObjectsRels);
    this._Tags = tagsBy5DObjectsRels;
  }

  public async search5DObjects(): Promise<void> {
    this.clientCommunicationService.showLoadingIndicator(true);

    let objInterface = "";
    let objRelName = "";
    if ("Civil" == this.discipline) {
      objInterface = "IARM5DObjectCivil";
      objRelName = "ARM5DCivilFDWTag";
    }
    else if ("Steel Structure" == this.discipline) {
      objInterface = "IARM5DObjectSteelStruture";
      objRelName = "ARM5DSteelStructureFDWTag";
    }
    else if ("Mechanical" == this.discipline) {
      objInterface = "IARM5DObjectMechanical";
      objRelName = "ARM5DMechanicalFDWTag";
    }
    else if ("Piping" == this.discipline) {
      objInterface = "IARM5DObjectPiping";
      objRelName = "ARM5DPipingFDWTag";
    }

    let _5DObjectList: any[];
    const result = await firstValueFrom(this.getObjects(objInterface, objRelName, 0));
    if (result["@odata.count"] > 0) {
      _5DObjectList = result["value"];

      if (result["@odata.count"] > 1000) {
        const apiCallCount: number = Math.ceil((result["@odata.count"] - 1000) / 1000)
        for (let inx = 0; inx < apiCallCount; inx++) {
          const skipCount: number = (inx + 1) * 1000;
          const resultAdditionalCall = await firstValueFrom(this.getObjects(objInterface, objRelName, skipCount));
          if (resultAdditionalCall["@odata.count"] > 0) {
            _5DObjectList = [..._5DObjectList, ...resultAdditionalCall["value"]];
          }
        }
      }

      if (_5DObjectList.length > 0) {
        //Set 5DObjects to Grid
        this._5DObjects = _5DObjectList;
        this._5DObjectsFiltered = _5DObjectList;
        //console.log('this._5DObjects ===> ', this._5DObjects);
        //Show Chart
        this.showPieChartBy5DObjects();
        //Set Tags to Grid
        this.setTagsToGrid();
      }
    }

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public showPieChartBy5DObjects(): void{
    this.getDistinctCategories();
    //console.log("Distinct Categories: ", this.distinctCategories);
    this.calculateTotalCost();
    //console.log("Total Cost ===> ", this.totalCost); // Output the total cost
    this.pieDataTemp = [];
    for (const category of this.distinctCategories) {
      //console.log("category ===> ", category);
      this.calculateSumCostByCategories(category);
      //console.log("this.calTotalCost ===> ", this.calTotalCost);
      const percentage = this.calTotalCost / this.totalCost;
      //console.log("const percentage ===> ", percentage);
      const newData = { category: category, value: percentage, text: this.calTotalCost.toString() };
      this.pieDataTemp.push(newData);
    }
    //console.log("this.pieDataTemp ===> ", this.pieDataTemp);
    this.chart5DObjectTitle = '[ ' + this.discipline + ' ] (5D) by Category';
    this.pieData = this.pieDataTemp;
    //console.log("this.pieData ===> ", this.pieData);
  }

  //#endregion Method End



  //#region API_Call Start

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

  public getObjects(objInterface: string, objRelName: string, skip: number): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?%24skip=${skip}&%24top=1000&%24filter=Interfaces%20eq%20'${objInterface}'&%24expand=${objRelName}_12&%24count=true`;
    const headers = new HttpHeaders({
      "Accept": "application/vnd.intergraph.data+json",
      "SPFConfigUID": this.currentCreateConfigUID
    });

    return this.httpClient.get(url, { headers });
  }

  public getFDWTags(filter: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Tags?$format=json&$top=100&$filter=(${filter})&$count=false`;
      const headers = new HttpHeaders({
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        "SPFConfigUID": this.currentCreateConfigUID
      });
      return this.httpClient.get(url, {headers});
  }

  //#endregion API_Call End

  //#region Custom API Start
  async progressTest(): Promise<void> {
    this.clientCommunicationService.showLoadingIndicator(true);
    this.search5DObjectsByCustomAPI();
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public async search5DObjectsByCustomAPI(): Promise<void> {

    this.clientCommunicationService.showLoadingIndicator(true);

    //Chart
    this.loadChartDataByCustomAPI();
    //5DObject
    (await
      //5DObject
      this.get5DObjectDataByCustomAPI("")).subscribe(
      (response) => {
        //const _5DDataList = response["Data"];
        const _5DDataList = response;
        if (_5DDataList) {
          this._5DObjects =  _5DDataList;
          console.log("this._5DObjects result ===> ", this._5DObjects);
          this.skip = 0;
          this.load5DObjectItems();
        }
      },
      (error) => {
        console.error('Error:', error);
      }
    );
    //Tag
    (await
      //Tag
      this.getTagDataByCustomAPI("")).subscribe(
      (response) => {
        //const _tagDataList = response["Data"];
        const _tagDataList = response;
        if (_tagDataList) {
          this._Tags =  _tagDataList;
          console.log("this.tagList result ===> ", this._Tags);
          this.skip = 0;
          this.loadTagItems();
        }
      },
      (error) => {
        console.error('Error:', error);
      }
    );

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public async get5DObjectsAndTagsByChartCategory(category: String): Promise<void> {
    this.clientCommunicationService.showLoadingIndicator(true);

    //5DObject
    (await
      //5DObject
      this.get5DObjectDataByCustomAPI(category)).subscribe(
      (response) => {
        const _5DDataList = response;
        if (_5DDataList) {
          this._5DObjects =  _5DDataList;
          console.log("this._5DObjects result ===> ", this._5DObjects);
          this.skip = 0;
          this.load5DObjectItems();
        }
      },
      (error) => {
        console.error('Error:', error);
      }
    );
    //Tag
    (await
      //Tag
      this.getTagDataByCustomAPI(category)).subscribe(
      (response) => {
        const _tagDataList = response;
        if (_tagDataList) {
          this._Tags =  _tagDataList;
          console.log("this.tagList result ===> ", this._Tags);
          this.skip = 0;
          this.loadTagItems();
        }
      },
      (error) => {
        console.error('Error:', error);
      }
    );

    this.clientCommunicationService.showLoadingIndicator(false);



    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public async loadChartDataByCustomAPI() {
    try {
      const result = await firstValueFrom(await this.getChartDataByCustomAPI());
      console.log("loadChartData result ===> ", result);
      if (result) {
        this.pieDataTemp = [];
        for (const chart of result) {
          const { CATEGORY: category, VALUE: percentage, TEXT: text } = chart;
          const newData = { category, value: percentage, text };
          this.pieDataTemp.push(newData);
        }

        console.log("Transformed Data ===> ", this.pieDataTemp);
        this.chart5DObjectTitle = '[ ' + this.discipline + ' ] (5D) by Category';
        this.pieData = this.pieDataTemp;
      }
    } catch (error) {
      console.error('Error:', error);
    }
  }

  public async getChartDataByCustomAPI(): Promise<Observable<any[]>> {
    let callAPITypeName = "";
    if ("Civil" == this.discipline) {
      callAPITypeName = "Civil5DDetails";
    }
    else if ("Steel Structure" == this.discipline) {
      callAPITypeName = "SteelStructure5DDetails";
    }
    else if ("Mechanical" == this.discipline) {
      callAPITypeName = "Mechanical5DDetails";
    }
    else if ("Piping" == this.discipline) {
      callAPITypeName = "Piping5DDetails";
    }
    const url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}/chart?config=${this.currentCreateConfigUID}&discipline=${this.discipline}`;
    console.log("getChartDataByCustomAPI() url ===> ", url);
    return this.httpClient.get<any[]>(url);
  }

  public async get5DObjectDataByCustomAPI(category: String): Promise<Observable<any[]>> {
    let callAPITypeName = "";
    if ("Civil" == this.discipline) {
      callAPITypeName = "Civil5DDetails";
    }
    else if ("Steel Structure" == this.discipline) {
      callAPITypeName = "SteelStructure5DDetails";
    }
    else if ("Mechanical" == this.discipline) {
      callAPITypeName = "Mechanical5DDetails";
    }
    else if ("Piping" == this.discipline) {
      callAPITypeName = "Piping5DDetails";
    }

    let url = '';
    if (0 == category.length) {
      url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}?config=${this.currentCreateConfigUID}`;
    } else {
      url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}/${this.currentCreateConfigUID}/${category}`;
    }

    //const url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}/paged?config=${this.currentCreateConfigUID}&pageNumber=1&pageSize=100`;
    //const url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}?config=${this.currentCreateConfigUID}`;
    console.log("get5DObjectDataByCustomAPI() url ===> ", url);
    return this.httpClient.get<any[]>(url);
  }

  public async getTagDataByCustomAPI(category: String): Promise<Observable<any[]>> {
    //const url = `${this.settingsService.settings.customApiUrl}/TagDetails/paged?config=${this.currentCreateConfigUID}&discipline=${this.discipline}&category=${category}&pageNumber=1&pageSize=100`;
    const url = `${this.settingsService.settings.customApiUrl}/TagDetails?config=${this.currentCreateConfigUID}&discipline=${this.discipline}&category=${category}`;
    console.log("getTagDataByCustomAPI() url ===> ", url);
    return this.httpClient.get<any[]>(url);
  }

  //#endregion Custom API End

  public pageChange5DObject({ skip, take }: PageChangeEvent): void {
    this.skip = skip;
    this.pageSize = take;
    this.load5DObjectItems();
  }

  public load5DObjectItems(): void {
    this._5DObjectList = {
      data: this._5DObjects.slice(this.skip, this.skip + this.pageSize),
      total: this._5DObjects.length,
    };
  }

  public pageChangeTag({ skip, take }: PageChangeEvent): void {
    this.skip = skip;
    this.pageSize = take;
    this.loadTagItems();
  }

  public loadTagItems(): void {
    this._TagList = {
      data: this._Tags.slice(this.skip, this.skip + this.pageSize),
      total: this._Tags.length,
    };
  }

  public all5DObjectData(): ExcelExportData {
    this.clientCommunicationService.showLoadingIndicator(true);
    console.log("all5DObjectData() this._5DObjects ===> ", this._5DObjects);
    const result: ExcelExportData = {
      data: process(this._5DObjects, {}).data
    };
    this.clientCommunicationService.showLoadingIndicator(false);

    return result;
  }

  public getAllTagData(): ExcelExportData {
    //this.clientCommunicationService.showLoadingIndicator(true);
    console.log("allTagData() this._Tags ===> ", this._Tags);
    const result: ExcelExportData = {
      data: process(this._Tags, {}).data
    };
    //this.clientCommunicationService.showLoadingIndicator(false);

    return result;
  }

  // public async allTagData(): Promise<ExcelExportData> {
  //   this.clientCommunicationService.showLoadingIndicator(true);
  //   console.log("allTagData() this._Tags ===> ", this._Tags);
  //   const result: ExcelExportData = {
  //     data: process(this._Tags, {}).data
  //   };
  //   this.clientCommunicationService.showLoadingIndicator(false);

  //   return result;
  // }

  public async allTagData() {
    this.clientCommunicationService.showLoadingIndicator(true);
    const result = await this.getAllTagData();

    this.clientCommunicationService.showLoadingIndicator(false);

    return result;
  }

  public refresh5DObjectData() {
    const isSelectedDiscipline = this.discipline;
    if(isSelectedDiscipline){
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

  public refresh5DObjectDataCustomAPI(): Observable<any[]> {
    let callAPITypeName = "";
    if ("Civil" == this.discipline) {
      callAPITypeName = "Civil5DDataBatchUpdate";
    }
    else if ("Steel Structure" == this.discipline) {
      callAPITypeName = "SteelStructure5DDataBatchUpdate";
    }
    else if ("Mechanical" == this.discipline) {
      callAPITypeName = "Mechanical5DDataBatchUpdate";
    }
    else if ("Piping" == this.discipline) {
      callAPITypeName = "Piping5DDataBatchUpdate";
    }

    const url = `${this.settingsService.settings.customApiUrl}/${callAPITypeName}/public?config=${this.currentCreateConfigUID}`;
    console.error('refresh5DObjectDataCustomAPI() - url:', url);
    return this.httpClient.post<any[]>(url, null);
  }

  reset() {
    const currentUrl = this.router.url;
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigateByUrl(currentUrl);
    });
  }

}
