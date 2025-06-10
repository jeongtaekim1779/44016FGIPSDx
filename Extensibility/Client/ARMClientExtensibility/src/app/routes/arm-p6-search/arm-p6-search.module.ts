import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMP6SearchComponent } from "./arm-p6-search.component";
import { ARMP6SearchRoutingModule } from "./arm-p6-search.routing.module";
import { GanttModule } from '@progress/kendo-angular-gantt';
import { DialogModule } from "@progress/kendo-angular-dialog";
import { GridModule } from "@progress/kendo-angular-grid";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
import { FormsModule } from "@angular/forms";
import { InputsModule } from "@progress/kendo-angular-inputs";
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMP6SearchRoutingModule, CommonModule, GanttModule, DialogModule, GridModule, ButtonsModule, FormsModule, InputsModule],
  declarations: [ARMP6SearchComponent]
})
export class ARMP6SearchModule {}
