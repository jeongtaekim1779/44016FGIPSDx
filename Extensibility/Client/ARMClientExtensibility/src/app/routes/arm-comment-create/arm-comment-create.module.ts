import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMCommentCreateComponent } from "./arm-comment-create.component";
import { ARMCommentCreateRoutingModule } from "./arm-comment-create.routing.module";
import { InputsModule } from "@progress/kendo-angular-inputs";
import { LabelModule } from "@progress/kendo-angular-label";
import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMCommentCreateRoutingModule, CommonModule, LabelModule, InputsModule, GridModule, ExcelModule, ButtonsModule ],
  declarations: [ARMCommentCreateComponent]
})
export class ARMCommentCreateModule {}
