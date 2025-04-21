import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMCommentSearchComponent } from "./arm-comment-search.component";
import { ARMCommentSearchRoutingModule } from "./arm-comment-search.routing.module";
import { InputsModule } from "@progress/kendo-angular-inputs";
import { LabelModule } from "@progress/kendo-angular-label";
import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMCommentSearchRoutingModule, CommonModule, LabelModule, InputsModule, GridModule, ExcelModule, ButtonsModule ],
  declarations: [ARMCommentSearchComponent]
})
export class ARMCommentSearchModule {}
