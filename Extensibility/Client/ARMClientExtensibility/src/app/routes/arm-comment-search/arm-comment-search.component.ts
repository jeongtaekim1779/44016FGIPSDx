import { HttpClient, HttpHeaders } from "@angular/common/http";
import { Component, OnInit, ViewChild, ViewEncapsulation } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";
import { Observable, firstValueFrom } from "rxjs";
import { SelectableSettings, SelectionEvent } from "@progress/kendo-angular-grid";
import { AbstractControl, FormBuilder, FormGroup, Validators } from "@angular/forms";
import { SortDescriptor, orderBy, CompositeFilterDescriptor, filterBy } from "@progress/kendo-data-query";
import { ObjectItem } from "../../classes/object-item";
import { SVGIcon, tableAddIcon, saveIcon, undoIcon, editAnnotationsIcon, commentsRemoveIcon, hyperlinkOpenIcon } from "@progress/kendo-svg-icons";
import { Router } from "@angular/router";
import { ExcelExportData } from "@progress/kendo-angular-excel-export";
import { process } from "@progress/kendo-data-query";

interface ColumnSetting {
  field: string;
  title: string;
  propertyDef: string;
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

  @ViewChild('grid') grid;
  public actionMenuItems : Array<ObjectItem> = [];

  // SVG Icons
  public tableAddSVG: SVGIcon = tableAddIcon;
  public saveSVG: SVGIcon = saveIcon;
  public hyperlinkOpenSVG: SVGIcon = hyperlinkOpenIcon;
  public undoSVG: SVGIcon = undoIcon;
  public editAnnotationsSVG: SVGIcon = editAnnotationsIcon;
  public commentsRemoveSVG: SVGIcon = commentsRemoveIcon;

  // DROPDOWNLIST binding data
  public dataStage: any[] = [];
  public dataCategory: any[] = [];
  public dataStatus: any[] = [];
  public dataPriority: any[] = [];
  public dataConfirmStatus: any[] = [];
  public dataActionDiscipline: any[] = [];
  public dataBoolean: any[] = [{DisplayAs: "Y"}, {DisplayAs: "N"}];
  public defaultItem: { text: string; value: number; DisplayAs: string } = {
    text: "Select size...",
    value: null,
    DisplayAs: null,
  };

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

  // Button controls
  public disableAddNewComment: boolean = true;
  public disableTransaction: boolean = true;

  // Grid
  public gridDataOriginal: any[] = [];
  public gridData: any[] = [];
  public gridColumnSettings: ColumnSetting[] = [];
  public gridColumns: ColumnSetting[] = [];
  public gridODataSearchFilter: string = "";
  public formGroupCreate: FormGroup;
  public formGroupEdit: FormGroup[] = [];
  // Grid Selection
  public selectedCommentOBIDs: any[] = [];
  public selectableSettings: SelectableSettings = {
    enabled: true,
    mode: "multiple",
  };
  // Grid Sort, Filter
  public gridSort: SortDescriptor[] = [];
  public gridFilter: CompositeFilterDescriptor = {
    logic: "and",
    filters: []
  };

  // Dialog
  public openTagViewAndMarkupDialog: boolean = false;
  public tagDocumentRel: any[] = [];
  public selectedTag: any;
  public selectedDocument: any;

  // Dialog - Thumbnail
  public openThumbnailDialog: boolean = false;
  public imageName: string = "";

  // Pre-defined enum list
  public enumMap: { columnItemUid: string[], uid: string, target: string }[] = [
    { columnItemUid: ['CI_ARMModelReviewCommentStage'], uid: 'e1CommentStage', target: 'dataStage' },
    { columnItemUid: ['CI_ARMModelReviewCommentCategory'], uid: 'e1CommentCategory', target: 'dataCategory' },
    { columnItemUid: ['CI_ARMModelReviewCommentStatus'], uid: 'e1CommentStatus', target: 'dataStatus' },
    { columnItemUid: ['CI_ARMModelReviewCommentPriority'], uid: 'e1CommentPriority', target: 'dataPriority' },
    { columnItemUid: ['CI_ARMModelReviewCommentConfirmStatus'], uid: 'e1CommentConfirmStatus', target: 'dataConfirmStatus' },
    { columnItemUid: ['CI_ARMModelReviewCommentActionByMain', 'CI_ARMModelReviewCommentActionByRelated1', 'CI_ARMModelReviewCommentActionByRelated2', 'CI_ARMModelReviewCommentActionByRelated3'], uid: 'e1CommentActionDiscipline', target: 'dataActionDiscipline' },
    { columnItemUid: ['CI_ARMModelReviewCommentConfirmStatus'], uid: 'e1CommentConfirmStatus', target: 'dataConfirmStatus' },
    { columnItemUid: ['CI_ARMModelReviewCommentActionByRelated1YN', 'CI_ARMModelReviewCommentActionByRelated2YN', 'CI_ARMModelReviewCommentActionByRelated3YN'], uid: '', target: 'dataBoolean' },
  ];

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient,
    private formBuilder: FormBuilder,
    private router: Router
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
    this.formGroupCreate = this.formBuilder.group({});
    this.allData = this.allData.bind(this);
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
    const collator = new Intl.Collator(undefined, { numeric: true });

    this.enumMap.forEach(item => {
      if (item.uid) {
        this.getEnumList(item.uid).subscribe(result => {
          if (result?.Items) {
            const sorted = result.Items.sort((a, b) => collator.compare(a.DisplayAs, b.DisplayAs));
            (this as any)[item.target] = sorted;  // `target`을 string으로 처리
          }
        });
      }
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

        // 4. Filtering Stage data by existing Stage data
        try {
          const result2 = await firstValueFrom(this.getModelReviewCommentObjectCommentStage(0));
          if (result2 && result2["value"]) {
            let distinctStages = Array.from(
              new Set(result2["value"].map(item => item.CI_ARMModelReviewCommentStage))
            );

            let totalCount = result2["@odata.count"];
            if (totalCount && totalCount > 1000) {
              const callCount = Math.ceil((totalCount - 1000) / 1000);
              try {
                for (let i = 0; i < callCount; i++) {
                  const result3 = await firstValueFrom(this.getModelReviewCommentObjectCommentStage((i + 1) * 1000));
                  if (result3 && result3["value"]) {
                    const newValues = result3["value"].map(item => item.CI_ARMModelReviewCommentStage);
                    newValues.forEach(value => {
                      if (!distinctStages.includes(value)) {
                        distinctStages.push(value);
                      }
                    });
                  }
                }
              } catch (error) {
                console.error('getModelReviewCommentObjectCommentStage Error:', error);
              }
            }

            this.dataStage = this.dataStage.filter(item =>
              distinctStages.includes(item.DisplayAs)
            );
            console.log(this.dataStage);
          }
        } catch (error) {
          console.error('getModelReviewCommentObjectCommentStage Error:', error);
        }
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
          field: columnItemDef["UID"],
          width: Number(_columnSize),
          title: _title ?? "No title",
          propertyDef: columnItemDef["Name"],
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

    console.log("⭐ gridColumns: ");
    console.log(this.gridColumns);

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

  public async onSearchClicked(showMessage: boolean = true) {
    // clear action menu
    this.actionMenuItems = [];
    this.clientCommunicationService.addItemsToActionMenu(this.actionMenuItems, false);

    this.grid.closeRow(this.grid.activeRowIndex);
    this.gridUndoEdit();
    this.selectedCommentOBIDs = [];
    this.setGridODataSearchFilter();
    this.clientCommunicationService.showLoadingIndicator(true);
    this.getModelReviewCommentObject(0).subscribe(async result => {
      if (result?.value) {
        let totalCount = result["@odata.count"];
        let _data = result["value"];

        // if data is more than 1000
        if (totalCount && totalCount > 1000) {
          const callCount = Math.ceil((totalCount - 1000) / 1000);
          try {
            for (let i = 0; i < callCount; i++) {
              const result2 = await firstValueFrom(this.getModelReviewCommentObject((i + 1) * 1000));
              if (result2 && result2["value"]) {
                _data = [..._data, ...result2["value"]];
              }
            }
          } catch (error) {
            console.error('onSearchClicked Error:', error);
          }
        }

        this.clientCommunicationService.showLoadingIndicator(false);
        // update boolean type true and false to Y and N
        for (let _row of _data) {
          for (let _col in _row) {
            if (_col.endsWith("YN") && _row[_col] !== null) {
              _row[_col] = _row[_col] ? "Y" : "N";
            }
          }
        }

        // TODO: manually remove unmatching stage
        if (this.inputStage["DisplayName"]) {
          _data = _data.filter(x => x?.CI_ARMModelReviewCommentStage === this.inputStage["DisplayName"]);
        }

        this.gridDataOriginal = _data;
        this.gridData = _data;
      }

      if (showMessage) {
        this.clientCommunicationService.showMessage(`${this.gridData.length} comments found.`);
      }
    });
  }

  private setGridODataSearchFilter(): void {
    this.gridODataSearchFilter = "Interfaces eq 'IARMModelReviewComment'";

    if (this.inputStage["DisplayName"]) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentStage eq '${encodeURIComponent(this.inputStage["DisplayName"])}'`;
    }

    if (this.inputCommentNo) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentNo eq '*${encodeURIComponent(this.inputCommentNo)}*'`;
    }

    if (this.inputArea) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentArea eq '*${encodeURIComponent(this.inputArea)}*'`;
    }

    if (this.inputUnit) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentUnit eq '*${encodeURIComponent(this.inputUnit)}*'`;
    }

    if (this.inputLineEquipNo) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentLineEquipNo eq '*${encodeURIComponent(this.inputLineEquipNo)}*'`;
    }

    if (this.inputCommentCategory["DisplayName"]) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentCategory eq '${encodeURIComponent(this.inputCommentCategory["DisplayName"])}'`;
    }

    if (this.inputCommentStatus["DisplayName"]) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentStatus eq '${encodeURIComponent(this.inputCommentStatus["DisplayName"])}'`;
    }

    if (this.inputConfirmStatus["DisplayName"]) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentConfirmStatus eq '${encodeURIComponent(this.inputConfirmStatus["DisplayName"])}'`;
    }

    if (this.inputPriority["DisplayName"]) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentPriority eq '${encodeURIComponent(this.inputPriority["DisplayName"])}'`;
    }

    if (this.inputActionBy["DisplayName"]) {
      if (this.checkboxActionBy) {
        let _filter = ` and (CI_ARMModelReviewCommentActionByMain eq '${encodeURIComponent(this.inputActionBy["DisplayName"])}'`;
        _filter += ` or CI_ARMModelReviewCommentActionByRelated1 eq '${encodeURIComponent(this.inputActionBy["DisplayName"])}'`;
        _filter += ` or CI_ARMModelReviewCommentActionByRelated2 eq '${encodeURIComponent(this.inputActionBy["DisplayName"])}'`;
        _filter += ` or CI_ARMModelReviewCommentActionByRelated3 eq '${encodeURIComponent(this.inputActionBy["DisplayName"])}'`;
        _filter += `)`;
        this.gridODataSearchFilter += _filter;
      } else {
        this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentActionByMain eq '${encodeURIComponent(this.inputActionBy["DisplayName"])}'`;
      }
    }

    if (this.inputCommentBy) {
      this.gridODataSearchFilter += ` and CI_ARMModelReviewCommentCommentBy eq '*${encodeURIComponent(this.inputCommentBy)}*'`;
    }
  }

  private clearMenuItems() {
    this.actionMenuItems = [];
    this.clientCommunicationService.addItemsToActionMenu(this.actionMenuItems, false);
  }

  public onGridSelectionChange(event: SelectionEvent) {
    this.actionMenuItems = [];

    if (this.selectedCommentOBIDs.length > 0) {
      this.disableTransaction = false;
      this.selectedCommentOBIDs.forEach(x => {
        this.actionMenuItems.push({
          name: x,
          obid: x,
          config: [this.contextInfoResponse.configs.create]
        });
      });

    } else {
    }
    this.disableTransaction = true;

    this.clientCommunicationService.addItemsToActionMenu(this.actionMenuItems, false);
  }

  public gridFilterChange(filter: CompositeFilterDescriptor): void {
    this.clearMenuItems();
    this.selectedCommentOBIDs = [];
    this.gridFilter = filter;
    this.gridData = filterBy(this.gridDataOriginal, this.gridFilter);
    this.gridUndoEdit();
  }

  public gridSortChanges(sort: SortDescriptor[]): void {
    this.clearMenuItems();
    this.selectedCommentOBIDs = [];
    this.gridSort = sort;
    this.gridData = orderBy(this.gridDataOriginal, this.gridSort);
    this.gridUndoEdit();
  }

  public async onAddNewCommentClicked() {
    if (this.formGroupCreate.invalid) {
      this.formGroupCreate.markAllAsTouched();
      this.clientCommunicationService.showMessage(`Some required fields are missing or invalid. Please complete all required fields.`);
      return;
    }

    // build body
    const _form = this.formGroupCreate["value"];
    const _body = {};
    _body["Class"] = "ARMModelReviewComment";
    _body["Name"] = _form["CI_ARMModelReviewCommentNo"];
    for (const element in _form) {
      const _propertyDef = this.getPropertyDefFromDisplayItemUID(element);
      if (_propertyDef) {
        if (this.checkIsEnumByColumnItemUID(element)) {
          if (_propertyDef.endsWith("YN")) {
            if (_form[element]?.DisplayAs) {
              _body[_propertyDef] = _form[element].DisplayAs === "Y" ? true : false;
            }
          } else {
            _body[_propertyDef] = _form[element]?.DisplayAs;
          }
        } else {
          _body[_propertyDef] = _form[element];
        }
      }
    }

    // update body to add a tag rel if tag exists
    try {
      const result = await firstValueFrom(this.getObjectByName("IFDWTag", _body["ARMModelReviewCommentLineEquipNo"]));
      if (result && result["value"] && result["value"][0]) {
        const tagOBID: string = result["value"][0]["OBID"];
        _body["ARMModelReviewCommentFDWTag_12@odata.bind"] = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`;
      }
    } catch (error) { }

    // send request to the server
    try {
      const result = await firstValueFrom(this.createModelReviewCommentObject(_body));
      if (result) {
        this.clientCommunicationService.showMessage(`The comment was successfully created.`);
        this.onSearchClicked(false);
      }
    } catch (error) {
      console.error('Add Error:', error);
      this.clientCommunicationService.showMessage(`Cannot create new comment: ${error.error.error.message}`);
    }
  }

  private getPropertyDefFromDisplayItemUID(displayItemUID: string): string {
    const findItem = this.gridColumns.find(x => x["field"] === displayItemUID);

    if (findItem) {
      return findItem["propertyDef"]?.toString();
    } else {
      return "";
    }
  }

  public getFormGroup(row: any = null): FormGroup {
    let _formGroup: FormGroup = this.formBuilder.group({});

    // for obid
    if (row) {
      _formGroup.addControl("OBID", this.formBuilder.control(row?.OBID? row.OBID : null, []));
    }

    for (const gridColumn of this.gridColumns) {
      let validators = [];
      const _field = gridColumn["field"];
      const _value = row? row[_field] : null;

      // set CI_ARMModelReviewCommentNo disabled when updating
      if (row && _field === "CI_ARMModelReviewCommentNo") continue;

      // if SPFCellMandatoryInd == true => add required validation
      if (gridColumn["mandatory"]) {
        validators.push(Validators.required);
      }

      // if displayItem's UID ends with "date" => add date validation
      if (_field?.toLowerCase().endsWith("date")) {
        validators.push(this.dateFormatValidator);
      }

      // if enum def found => add enum validation
      const enumItem = this.getEnumByColumnItemUID(_field);

      if (enumItem) {
        const enumValues = this[enumItem.target];
        _formGroup.addControl(_field, this.formBuilder.control(_value, validators));
        this[enumItem.target] = enumValues;
      }
      else {
        // Enum이 없는 경우는 그냥 일반 FormControl 추가
        _formGroup.addControl(_field, this.formBuilder.control(_value, validators));
      }
    }

    return _formGroup;
  }

  public onCreateCommentClicked(): void {
    this.formGroupCreate = this.getFormGroup();

    this.disableAddNewComment = false;
    this.grid.addRow(this.formGroupCreate);
  }

  public checkIsEnumByColumnItemUID(columnItemUid: string): boolean {
    return this.enumMap.some(e => e.columnItemUid.includes(columnItemUid));
  }

  public getEnumByColumnItemUID(columnItemUid: string) {
    return this.enumMap.find(e => e.columnItemUid.includes(columnItemUid));
  }

  public getEnumDataByColumnItemUID(columnItemUid: string) {
    const enumItem = this.enumMap.find(e => e.columnItemUid.includes(columnItemUid));
    if (!enumItem) return [];

    const targetName = enumItem.target;
    return this[targetName] || [];
  }

  private dateFormatValidator(control: AbstractControl) {
    const value = control.value;

    if (!value) return null;

    // const regex = /^\d{4}[-/]\d{2}[-/]\d{2}$/;
    const regex = /^(0[1-9]|[12][0-9]|3[01])-(0[1-9]|1[0-2])-\d{4}$/;
    const valid = regex.test(value);

    return valid ? null : { invalidDateFormat: true };
  }

  public onCreateCommentListClicked(): void {
    this.router.navigate(['/arm-comment-create']);
  }

  public onEditClicked(): void {
    let _form;
    let rowIndex: number = 0;
    for (const row of this.gridData) {
      if (this.selectedCommentOBIDs.includes(row["OBID"])) {
        _form = this.getFormGroup(row);
        this.formGroupEdit.push(_form);
        this.grid.editRow(rowIndex, _form);
      }
      rowIndex++;
    }
  }

  public onUndoEditClicked(): void {
    this.gridUndoEdit();
  }

  private gridUndoEdit(): void {
    // close all current editing rows
    for (let index: number = 0; index < this.gridData.length; index++) {
      this.grid.closeRow(index);
    }
    this.formGroupEdit = [];
  }

  public async onSaveClicked() {
    // validation before updating
    this.formGroupEdit.forEach(x => x.markAllAsTouched());

    const hasInvalid = this.formGroupEdit.some(x => x.invalid);
    if (hasInvalid) {
      this.clientCommunicationService.showMessage('Some required fields are missing or invalid. Please complete all required fields.');
      return;
    }
    // let isInvalid: boolean = false;
    // this.formGroupEdit.forEach(x => {
    //   x.markAllAsTouched();
    //   if (x.invalid) {
    //     isInvalid = true;
    //   }
    // });

    // if (isInvalid) {
    //   this.clientCommunicationService.showMessage(`Some required fields are missing. Please complete all required fields.`);
    //   return;
    // }

    if (confirm(`Are you sure you want to update selected ${this.formGroupEdit.length} item(s)?`)) {
      this.clientCommunicationService.showLoadingIndicator(true);

      let hasUpdated: boolean = false;
      for (const editForm of this.formGroupEdit) {
        const _form = editForm["value"];
        const _body = {};
        const commentOBID: string = _form["OBID"];

        const originalData = this.gridDataOriginal.find(x => x["OBID"] == _form["OBID"]);
        for (const element in _form) {
          if (originalData[element] === _form[element]) continue;
          const _propertyDef = this.getPropertyDefFromDisplayItemUID(element);
          if (_propertyDef) {
            if (this.checkIsEnumByColumnItemUID(element)) {
              if (_propertyDef.endsWith("YN")) {
                if (_form[element]?.DisplayAs) {
                  _body[_propertyDef] = _form[element].DisplayAs === "Y" ? true : false;
                }
              } else {
                _body[_propertyDef] = _form[element]?.DisplayAs;
              }
            } else {
              _body[_propertyDef] = _form[element];
            }
          }
        }

        // skip if there is no change
        if (Object.keys(_body).length === 0) continue;

        // update body to add a tag rel if tag exists
        try {
          const result = await firstValueFrom(this.getObjectByName("IFDWTag", _body["ARMModelReviewCommentLineEquipNo"]));
          if (result && result["value"] && result["value"][0]) {
            const tagOBID: string = result["value"][0]["OBID"];
            _body["ARMModelReviewCommentFDWTag_12@odata.bind"] = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${tagOBID}')`;
          }
        } catch (error) { }

        // delete existing tag rel
        if (originalData["ARMModelReviewCommentFDWTag_12"].length > 0 && (originalData["ARMModelReviewCommentLineEquipNo"] !== _body["ARMModelReviewCommentLineEquipNo"])) {
          try {
            const result = await firstValueFrom(this.deleteRelationship(commentOBID, "ARMModelReviewCommentFDWTag_12"));
          } catch (error) { }
        }

        // call api
        try {
          const result = await firstValueFrom(this.updateModelReviewCommentObject(commentOBID, _body));
          hasUpdated = true;
        } catch (error) {
          console.error('Add Error:', error);
          this.clientCommunicationService.showMessage(`Cannot update comments: ${error.error.error.message}`);
        }
      }

      if (hasUpdated) {
        this.clientCommunicationService.showMessage(`Comments has been successfully updated.`);
      } else {
        this.clientCommunicationService.showMessage(`No changes were identified. The data remains the same as before.`);
      }

      this.onSearchClicked(false);
      this.formGroupEdit = [];
      this.clientCommunicationService.showLoadingIndicator(false);
    }
  }

  public async onDeleteClicked() {
    const removeItems: any[] = this.gridData.filter(x => this.selectedCommentOBIDs.includes(x["OBID"]));
    const removeItemsName: string = removeItems.map(x => x["Name"]).join(', ');
    if (confirm(`Are you sure you want to delete selected ${removeItems.length} item(s)?: ${removeItemsName}`)) {
      this.clientCommunicationService.showLoadingIndicator(true);

      for (const obid of this.selectedCommentOBIDs) {
        try {
          const result = await firstValueFrom(this.deleteModelReviewCommentObject(obid));
        } catch (error) {
          console.error('Delete Error:', error);
        }
      }

      this.clientCommunicationService.showMessage(`${removeItems.length} comments were successfully deleted.`);
      this.onSearchClicked(false);
      this.clientCommunicationService.showLoadingIndicator(false);
    }
  }

  public hasTagRelationships(tagRow: any): boolean {
    return tagRow["ARMModelReviewCommentFDWTag_12"]?.length > 0;
  }

  public async onTagRelationshipClicked(commentRow: any) {
    const tagObject = commentRow["ARMModelReviewCommentFDWTag_12"][0];
    const tagOBID = tagObject["OBID"];
    if (!tagOBID) return;

    this.clientCommunicationService.showLoadingIndicator(true);
    this.tagDocumentRel = [];
    this.selectedTag = tagObject;
    this.openTagViewAndMarkupDialog = true;

    try {
      const result = await firstValueFrom(this.getObjectByOBID(tagOBID, "EDG_SPFNTagToDocument"));
      if (result && result["value"]) {
        const _documents = result["value"].filter(x => x["Name"]?.toLowerCase().includes("s3d"));
        this.tagDocumentRel = _documents;
      }
    } catch (error) { }
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  public async open3DModelForTagAndDocument(documentRow: any) {
    this.selectedDocument = documentRow;

    try {
      const result = await firstValueFrom(this.getObjectByOBID(documentRow["OBID"], "EDG_SPFViewableFiles"));
      if (result && result["value"]) {
        const _binzFile = result["value"].find(x => x["Name"]?.toLowerCase().includes("binz"));

        if (_binzFile) {
          const url = this.buildViewAndMarkupURL(_binzFile);
          window.open(url);
        }
      }
    } catch (error) { }
  }

  // private buildViewAndMarkupURL(binzFile: any): string {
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
  //   result += `ContextObjectOBIDs=${encodeURIComponent(`["${this.selectedDocument["OBID"]}"]`)};`;
  //   result += `data=${encodeURIComponent(`{"selectUIDs":["${this.selectedTag["UID"]}"]}`)};`;
  //   result += `DisplayName=${encodeURIComponent(`View ${this.selectedTag["Name"]} in ${this.selectedDocument["Name"]}`)};`;
  //   result += `file=${encodeURIComponent(`{"obid":"${binzFile["OBID"]}","name":"${binzFile["Name"]}","config":"${this.contextInfoResponse.configs.create}","entityType":"SPFDesignFile","queryContextConfig":"${this.contextInfoResponse.configs.create}"}`)};`;
  //   result += `fileComposition=${encodeURIComponent(`{"obid":"${this.selectedDocument["OBID"]}","name":"${this.selectedDocument["Name"]}","config":"${this.contextInfoResponse.configs.create}","entityType":"FDWDocumentVersion","data":{"Description":"${this.selectedDocument["CI_Description"]}","UID":"${this.selectedDocument["UID"]}"},"queryContextConfig":"${this.contextInfoResponse.configs.create}"}`)};`;

  //   return result;
  // }
  private buildViewAndMarkupURL(binzFile: any): string {
    const baseURL = `${this.settingsService.settings.clientUrl}/#/viewAndMarkup;`;

    const config = this.contextInfoResponse.configs.create;
    const methodOBID = "000ETIA";
    const contextOBID = this.selectedDocument["OBID"];
    const selectUID = this.selectedTag["UID"];
    const fileOBID = binzFile["OBID"];
    const fileCompositionOBID = this.selectedDocument["OBID"];

    const result =
      baseURL +
      `config=${encodeURIComponent(`["${config}"]`)};` +
      `MethodOBID=${encodeURIComponent(methodOBID)};` +
      `ContextObjectOBIDs=${encodeURIComponent(`["${contextOBID}"]`)};` +
      `data=${encodeURIComponent(JSON.stringify({ selectUIDs: [selectUID] }))};` +
      `ClientAPI=Navigate;` +
      `fileOBID=${encodeURIComponent(fileOBID)};` +
      `fileCompositionOBID=${encodeURIComponent(fileCompositionOBID)};` +
      `fileConfig=${encodeURIComponent(config)}`;

    return result;
  }


  public showThumbnail(imageName: string) {
    this.openThumbnailDialog = true;
    this.imageName = imageName;
  }

  public allData(): ExcelExportData {
    const result: ExcelExportData = {
      data: process(this.gridDataOriginal, {}).data
    };

    return result;
  }

  /* sdx ootb apis */
  private getEnumList(enumListUID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/SelectLists('${enumListUID}')?$expand=Items,Descendants`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.get(url, {headers});
  }

  public getSPFColumnSetColumnItem12(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${columnSetOBID}')/SPFColumnSetColumnItem_12?$top=1000&$orderby=OrderValue`;
    return this.httpClient.get(url);
  }

  public getAllLinkInterfacePropertiesForObject(columnSetOBID: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/GetAllLinkInterfacePropertiesForObject`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });
    const body = `{
      "ObjectID": "${columnSetOBID}",
      "RelDefUIDWithDirection": "+SPFColumnSetColumnItem",
      "ColumnSetUID": "CS_ColumnItemWithRelListEdit"
    }`;
    return this.httpClient.post(url, body, {headers});
  }

  private getColumnSetARMModelReviewComment(): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/ColumnSets?$filter=Name eq 'ARMModelReviewComment'&$top=1000`;
    return this.httpClient.get(url);
  }

  private getObjectByName(interfaceDef: string, name: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$filter=Interfaces eq '${interfaceDef}' and Name eq '${name}'&$count=true`;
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

  private deleteRelationship(obid: string, relName: string): Observable<any> {
    let url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${obid}')/${relName}/$ref`;

    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
      'spfdeletetransition': 'Deleted'
    });

    return this.httpClient.delete(url, { headers });
  }

  // Review Comment CRUD
  private getModelReviewCommentObject(skip: number): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$skip=${skip}&$filter=${this.gridODataSearchFilter}&$count=true&$expand=ARMModelReviewCommentFDWTag_12&$orderby=LastUpdatedDate desc&$top=1000`;
    const headers = new HttpHeaders({
      'Accept': 'application/vnd.intergraph.columnset.CS_ARMModelReviewComment+json',
    });

    return this.httpClient.get(url, {headers});
  }

  private getModelReviewCommentObjectCommentStage(skip: number): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects?$skip=${skip}&$filter=Interfaces eq 'IARMModelReviewComment'&$count=true&$top=1000&$select=CI_ARMModelReviewCommentStage&$orderby=LastUpdatedDate desc`;
    const headers = new HttpHeaders({
      'Accept': 'application/vnd.intergraph.columnset.CS_ARMModelReviewComment+json',
    });

    return this.httpClient.get(url, {headers});
  }

  private deleteModelReviewCommentObject(obid: string): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${obid}')`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
      'spfdeletetransition': 'Deleted',
    });

    return this.httpClient.delete(url, {headers});
  }

  private createModelReviewCommentObject(body: any): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.post(url, body, {headers});
  }

  private updateModelReviewCommentObject(obid: string, body: any): Observable<any> {
    const url = `${this.settingsService.settings.serverUrl}/v2/SDA/Objects('${obid}')`;
    const headers = new HttpHeaders({
      'Accept': 'application/json,application/vnd.intergraph.data+json',
    });

    return this.httpClient.patch(url, body, {headers});
  }
}
