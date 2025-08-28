import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ARMCommentSearchComponent } from "./arm-comment-search.component";
import { ARMCommentSearchRoutingModule } from "./arm-comment-search.routing.module";
import { InputsModule } from "@progress/kendo-angular-inputs";
import { LabelModule } from "@progress/kendo-angular-label";
import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
import { DropDownListModule } from "@progress/kendo-angular-dropdowns";
import { ToolBarModule } from '@progress/kendo-angular-toolbar';
import { ReactiveFormsModule } from '@angular/forms';
import { IconsModule } from '@progress/kendo-angular-icons';
import { DialogModule, WindowModule } from "@progress/kendo-angular-dialog";
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMCommentSearchRoutingModule, CommonModule, FormsModule, LabelModule, InputsModule, GridModule, ExcelModule, ButtonsModule, DropDownListModule, ToolBarModule, ReactiveFormsModule, IconsModule, DialogModule, WindowModule ],
  declarations: [ARMCommentSearchComponent]
})
export class ARMCommentSearchModule {}
