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


  //Get Discipline5DObject from settins.json
  public settingsDiscipline5DObject: any;
  public disciplineList: Array<string> = []; // JSON 데이터로 채울 배열

  public columnItems: any[] = [];
  public _5dObjectsDefs: any[] = [];

  public configList: any[] = [];
  public currentCreateConfigUID: string = "";

  public tab5DObjectTitle: string = '';
  public chart5DObjectTitle: string = '';
  public _5DObjects: any[];
  public _5DObjectsFiltered: any[];

  public tagList: any[];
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

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient,
    private intl: IntlService,
  ) {
    //this.clientCommunicationService.showLoadingIndicator(false);
    //Get Discipline5DObject
    this.settingsDiscipline5DObject = this.settingsService.settings.discipline5DObject;
    this.disciplineList = this.settingsDiscipline5DObject["discipline5DObjectList"];
    this._5dObjectsDefs = this.settingsService.settings._5dObjectDefs;
    this.labelContent = this.labelContent.bind(this);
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

  public selectionChange(value: any): void {
    //console.log("selectionChange ===> ", value);
    this.resetFilters();
    this.tab5DObjectTitle = value;
    if("Civil" == value){
      this.loadColumnSetsAndColumItems("ARM5DCivil");
      this.search5DObjects(value);
    }
    else if("Steel Structure" == value){
      this.loadColumnSetsAndColumItems("ARM5DSteelStructure");
      this.search5DObjects(value);
    }
    else if("Mechanical" == value){
      this.loadColumnSetsAndColumItems("ARM5DMechanical");
      this.search5DObjects(value);
    }
  }

  private getDistinctCategories(discipline: string): void {
    let categories = [];

    if("Civil" == discipline){
      categories = this._5DObjects.map(obj => obj['ARM5DObjCivilCategories']);
    }
    else if("Steel Structure" == discipline){
      categories = this._5DObjects.map(obj => obj['ARM5DObjSteelStructureCategories']);
    }
    else if("Mechanical" == discipline){
      categories = this._5DObjects.map(obj => obj['ARM5DObjMechanicalCategories']);
    }

    //const categories = this._5DObjects.map(obj => obj['ARM5DObjCivilCategories']);
    this.distinctCategories = Array.from(new Set(categories));
  }

  private calculateTotalCost(discipline: string): void {
    if("Civil" == discipline){
      this.totalCost = this._5DObjects.reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjCivilTotalCost']), 0);
    }
    else if("Steel Structure" == discipline){
      this.totalCost = this._5DObjects.reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjSteelStructureTotalCost']), 0);
    }
    else if("Mechanical" == discipline){
      this.totalCost = this._5DObjects.reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjMechanicalTotalCost']), 0);
    }
  }

  private calculateSumCostByCategories(discipline: string, category: string): void {
    if("Civil" == discipline){
      this.calTotalCost = this._5DObjects
      .filter(obj => obj['ARM5DObjCivilCategories'] === category) // Filter by 'category'
      .reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjCivilTotalCost']), 0); // Sum the costs
    }
    else if("Steel Structure" == discipline){
      this.calTotalCost = this._5DObjects
      .filter(obj => obj['ARM5DObjSteelStructureCategories'] === category) // Filter by 'category'
      .reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjSteelStructureTotalCost']), 0); // Sum the costs
    }
    else if("Mechanical" == discipline){
      this.calTotalCost = this._5DObjects
      .filter(obj => obj['ARM5DObjMechanicalCategories'] === category) // Filter by 'category'
      .reduce((sum, obj) => sum + this.convertStringToNumber(obj['ARM5DObjMechanicalTotalCost']), 0); // Sum the costs
    }
  }

  private convertStringToNumber(value: string): number {
    const cleanedStr = value.replace(/,/g, "");
    const num = Number(cleanedStr);
    return isNaN(num) ? 0 : num;
  }

  public labelContent(args: SeriesLabelsContentArgs): string {
    // return `${args.dataItem.category}  ${this.intl.formatNumber(args.dataItem.value, "p2")} : ${args.dataItem.text}`;
    return `${args.dataItem.category} : ${args.dataItem.text} (${this.intl.formatNumber(args.dataItem.value, "p2")})`;
  }

  public resetFilters() {
    this.filter = {
      logic: "and",
      filters: []
    };

    this.filterChange(this.filter, this.tab5DObjectTitle);
  }

  public async onSeriesClick(event: SeriesClickEvent): Promise<void> {
    this.clientCommunicationService.showLoadingIndicator(true);

    const category = event.category;
    const value = event.value;
    // Perform actions based on the clicked segment
    console.log(`Clicked on category: ${category}, value: ${value}`);

    let discipline = this.tab5DObjectTitle;
    let field = "";
    if(discipline == "Civil"){
      field = "ARM5DObjCivilCategories"
    }
    else if(discipline == "Steel Structure"){
      field = "ARM5DObjSteelStructureCategories"
    }
    else if(discipline == "Mechanical"){
      field = "ARM5DObjMechanicalCategories"
    }

    this.resetFilters();
    const nameFilter: FilterDescriptor = {
      field: field,
      operator: "contains",
      value: category
    };
    this.filter.filters.push(nameFilter);
    this.filterChange(this.filter, discipline);

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public filterChange(filter: CompositeFilterDescriptor, discipline:string): void {
    this.filter = filter;
    console.log("this._5DObjects ===> ", this._5DObjects);
    console.log("filterBy(this._5DObjectsFiltered, this.filter) ===> ", filterBy(this._5DObjectsFiltered, this.filter));
    this._5DObjects = filterBy(this._5DObjectsFiltered, this.filter);

    //Set Filtered Tag List to Grid
    this.setTagsToGrid(discipline);
  }

  public onTabSelect(e: SelectEvent): void {
    console.log(e);
  }

  public async init() {
    this.clientCommunicationService.showLoadingIndicator(true);
    // this.loadColumnSetsAndColumItems("ARM5DCivil");
    // this.search5DObjects("ARM5DCivilLists", "Civil");

    // get configs
    try {
      const result = await firstValueFrom(this.getConfigs());
      if (result && result["value"]) {
        this.configList = result["value"];
        console.log("this.configList ===> ", this.configList);
        this.setCurrentConfigAndParentConfig();
      }
    } catch (error) {
      console.error('Error:', error);
    }

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  // public async init() {
  //   try {
  //     const result = await firstValueFrom(this.getConfigs());
  //     if (result && result["value"]) {
  //       this.configList = result["value"];
  //     }
  //   } catch (error) {
  //     console.error('Error:', error);
  //   }
  // }

  // public getConfigs(): Observable<any> {
  //   const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Configs?$orderby=DisplayName&$filter=ParentUID eq 'PL_FGIP' and QuerySelected eq true`;
  //   return this.httpClient.get(url);
  // }

  public getConfigs(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/User/Configs`;
    return this.httpClient.get(url);
  }

  public setCurrentConfigAndParentConfig(): void {
    const createScopeSelected: any = this.configList.find(x => x.CreateSelected == true);

    if (createScopeSelected) {
      this.currentCreateConfigUID =  createScopeSelected.ConfigUID;
      console.log("this.currentCreateConfigUID ===> ", this.currentCreateConfigUID);
    }
  }

  //#region ColumnSet
  public loadColumnSetsAndColumItems(columnSetName: string): void {
    // this.clientCommunicationService.showLoadingIndicator(true);
    this.getColumnSet(columnSetName).subscribe(
      (response) => {
        if (response || response["value"] || response["value"][0]) {
          const columnSetOBID: string = response["value"][0]["Id"].toString();
          this.getSPFColumnSetColumnItem12(columnSetOBID).subscribe(
            (response) => {
              if (response || response["value"] || response["value"][0]) {

                this.columnItems = response["value"];
                console.log('this.columnItems === > ', this.columnItems);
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

  public getColumnSet(columnSetName: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/ColumnSets?$filter=Name eq '${columnSetName}'&$top=1000`;
    return this.httpClient.get(url);
  }

  public getSPFColumnSetColumnItem12(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${columnSetOBID}')/SPFColumnSetColumnItem_12?$top=1000&$orderby=OrderValue`;
    return this.httpClient.get(url);
  }
  //#endregion

  public setTagsToGrid(discipline: string){
    //Set Tags to Grid
    let tagListFrom5DObjects: any[] = [];
    if("Civil" == discipline){
      tagListFrom5DObjects = this._5DObjects.map(item => item.ARM5DCivilFDWTag_12);
    }
    else if("Steel Structure" == discipline){
      tagListFrom5DObjects = this._5DObjects.map(item => item.ARM5DSteelStructureFDWTag_12);
    }
    else if("Mechanical" == discipline){
      tagListFrom5DObjects = this._5DObjects.map(item => item.ARM5DMechanicalFDWTag_12);
    }
    console.log('tagListFrom5DObjects ===> ', tagListFrom5DObjects);
    const tagsBy5DObjectsRels = tagListFrom5DObjects.map(subArray => subArray[0]);
    console.log("tagsBy5DObjectsRels ===> ", tagsBy5DObjectsRels);
    this.tagList = tagsBy5DObjectsRels;
  }

  public async search5DObjects(discipline: string): Promise<void> {
    this.clientCommunicationService.showLoadingIndicator(true);

    let objInterface = "";
    let objRelName = "";
    if("Civil" == discipline){
      objInterface = "IARM5DObjectCivil";
      objRelName = "ARM5DCivilFDWTag";
    }
    else if("Steel Structure" == discipline){
      objInterface = "IARM5DObjectSteelStruture";
      objRelName = "ARM5DSteelStructureFDWTag";
    }
    else if("Mechanical" == discipline){
      objInterface = "IARM5DObjectMechanical";
      objRelName = "ARM5DMechanicalFDWTag";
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

      //Set 5DObjects to Grid
      this._5DObjects = _5DObjectList;
      this._5DObjectsFiltered = _5DObjectList;
      console.log('this._5DObjects ===> ', this._5DObjects);
      //Show Chart
      this.showPieChartBy5DObjects(discipline);
      //Set Tags to Grid
      this.setTagsToGrid(discipline);

    }


    // this.get5DObjects(_5DObjectType).subscribe(
    //   (response) => {
    //     if (response || response["value"] || response["value"][0]) {
    //       console.log("response ===> ", response);
    //       //Set 5DObjects to Grid
    //       this._5DObjects = response["value"];
    //       this._5DObjectsFiltered = response["value"];
    //       console.log('this._5DObjects ===> ', this._5DObjects);
    //       //Show Chart
    //       this.showPieChartBy5DObjects(discipline);
    //       //Set Tags to Grid
    //       this.setTagsToGrid(discipline);

    //       //#region
    //       // const allTagUniqueNames = Array.from(new Set(tagListFrom5DObjects.flatMap(subArray =>
    //       //   subArray.map(tag => tag.Name)
    //       // )));
    //       // console.log("const allTagUniqueNames === > ", allTagUniqueNames); // Outputs all unique Name values
    //     //   let accumulatedTagList: any[] = [];
    //     //   let filter = '';
    //     //   let count = 0;
    //     //   for (const tagName of allTagUniqueNames) {
    //     //     if ((count > 0 && count % 100 === 0) || (count === allTagUniqueNames.length - 1)) {
    //     //       console.log("filter ===> ", filter);
    //     //       this.getFDWTags(filter).subscribe(
    //     //         (response) => {
    //     //           if (response || response["value"] || response["value"][0]) {
    //     //               //Set tagList to Grid
    //     //               accumulatedTagList = accumulatedTagList.concat(response["value"]);
    //     //               console.log("Accumulated Tag List ===>", accumulatedTagList);
    //     //               this.tagList = accumulatedTagList;
    //     //           }
    //     //         },
    //     //         (error) => {
    //     //           console.error('Error:', error);
    //     //           this.clientCommunicationService.showMessage(`Error fetching data : ${filter}.`);
    //     //         }
    //     //       );
    //     //       filter = '';
    //     //       //break;
    //     //     }
    //     //     if (filter) {
    //     //       filter += ' or ';
    //     //     }
    //     //     filter += `Name eq '${tagName}'`;
    //     //     count++;
    //     //   }
    //     //#endregion
    //     }
    //   },
    //   (error) => {
    //     console.error('Error:', error);
    //     this.clientCommunicationService.showMessage(`Cannot find interfaceDef : ${_5DObjectType}.`);
    //   }
    // );

    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public showPieChartBy5DObjects(discipline: string): void{
    this.getDistinctCategories(discipline);
    //console.log("Distinct Categories: ", this.distinctCategories);
    this.calculateTotalCost(discipline);
    //console.log("Total Cost ===> ", this.totalCost); // Output the total cost
    this.pieDataTemp = [];
    for (const category of this.distinctCategories) {
      //console.log("category ===> ", category);
      this.calculateSumCostByCategories(discipline, category);
      //console.log("this.calTotalCost ===> ", this.calTotalCost);
      const percentage = this.calTotalCost / this.totalCost;
      //console.log("const percentage ===> ", percentage);
      const newData = { category: category, value: percentage, text: this.calTotalCost.toString() };
      this.pieDataTemp.push(newData);
    }
    //console.log("this.pieDataTemp ===> ", this.pieDataTemp);
    this.chart5DObjectTitle = '[ ' + discipline + ' ] (5D) by Category';
    this.pieData = this.pieDataTemp;
  }

  public get5DObjects(_5DObjectType: string): Observable<any> {
    if("ARM5DCivilLists" == _5DObjectType){
      const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IARM5DObjectCivil'&$expand=ARM5DCivilFDWTag_12&$top=50000`;
      const headers = new HttpHeaders({
        "Accept": "application/vnd.intergraph.data+json",
        "SPFConfigUID": this.currentCreateConfigUID
        //'Accept': 'application/vnd.intergraph.columnset.CS_ARM5DCivil+json'
      });
      return this.httpClient.get(url, {headers});
    }
    else if("ARM5DSteelStructureLists" == _5DObjectType){
      const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IARM5DObjectSteelStruture'&$expand=ARM5DSteelStructureFDWTag_12&$top=50000`;
      const headers = new HttpHeaders({
        "Accept": "application/vnd.intergraph.data+json",
        "SPFConfigUID": this.currentCreateConfigUID
        //'Accept': 'application/vnd.intergraph.columnset.CS_ARM5DCivil+json'
      });
      return this.httpClient.get(url, {headers});
    }
    else if("ARM5DMechanicalLists" == _5DObjectType){
      const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IARM5DObjectMechanical'&$expand=ARM5DMechanicalFDWTag_12&$top=50000`;
      const headers = new HttpHeaders({
        "Accept": "application/vnd.intergraph.data+json",
        "SPFConfigUID": this.currentCreateConfigUID
        //'Accept': 'application/vnd.intergraph.columnset.CS_ARM5DCivil+json'
      });
      return this.httpClient.get(url, {headers});
    }
    else{
      return of([]);
    }
  }

  public getObjects(objInterface: string, objRelName: string, skip: number): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?%24skip=${skip}&%24top=1000&%24filter=Interfaces%20eq%20'${objInterface}'&%24expand=${objRelName}_12&%24count=true`;
    const headers = new HttpHeaders({
      "Accept": "application/vnd.intergraph.data+json",
      "SPFConfigUID": this.currentCreateConfigUID
    });

    return this.httpClient.get(url, { headers });
  }

  // public get5DObjects(_5DObjectType: string): Observable<any> {
  //   let url = '';
  //   if("ARM5DCivilLists" == _5DObjectType){
  //     url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IARM5DObjectCivil'&$expand=ARM5DCivilFDWTag_12&$top=10000`;
  //   }
  //   else if("ARM5DSteelStructureLists" == _5DObjectType){
  //     url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IARM5DObjectSteelStruture'&$expand=ARM5DSteelStructureFDWTag_12&$top=10000`;
  //   }
  //   else if("ARM5DMechanicalLists" == _5DObjectType){
  //     url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq 'IARM5DObjectMechanical'&$expand=ARM5DMechanicalFDWTag_12&$top=10000`;
  //   }
  //   const headers = new HttpHeaders({
  //     'Accept': 'application/vnd.intergraph.data+json'
  //   });
  //   return this.httpClient.get(url, {headers});
  // }

  public getFDWTags(filter: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Tags?$format=json&$top=100&$filter=(${filter})&$count=false`;
      const headers = new HttpHeaders({
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      });
      return this.httpClient.get(url, {headers});
  }

  // public createVIReportObjectTagRel(reldef: string, viObjectOBID: string, tagOBID: string): Observable<any> {
  //   const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${viObjectOBID}')/${reldef}_12/$ref`;

  //   const headers = new HttpHeaders({
  //     'Accept': 'application/vnd.intergraph.data+json',
  //     "SPFConfigUID": this.currentCreateConfigUID
  //   });

  //   const body = {
  //     "@odata.id": `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`
  //   };

  //   return this.httpClient.post(url, body, { headers });
  // }

  // public get5DObjects(_5DObjectType: string): Observable<any> {
  //   const url = `${this.settingsService.settings.serverUrl}/v2/SDA/${_5DObjectType}?$format=json&$top=25&$filter=contains(Discipline,'*')&$count=false`;
  //   return this.httpClient.get(url);
  // }

}
