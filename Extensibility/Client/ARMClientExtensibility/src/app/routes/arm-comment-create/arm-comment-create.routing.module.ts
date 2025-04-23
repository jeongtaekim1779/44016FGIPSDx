import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { ARMCommentCreateComponent } from "./arm-comment-create.component";

const routes: Routes = [{ path: "", component: ARMCommentCreateComponent }];
/**
 * Defines the routes for area example
 *
 */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ARMCommentCreateRoutingModule {}
