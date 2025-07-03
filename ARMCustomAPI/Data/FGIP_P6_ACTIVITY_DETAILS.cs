using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data
{
    public class FGIP_P6_ACTIVITY_DETAILS
    {
        [Key] public string? CONFIG { get; set; }
        [Key] public int? ID { get; set; }
        public int? PARENT_TASK_ID { get; set; }
        public int? LEVEL { get; set; }
        public string? CATEGORY { get; set; }
        public string? TAG { get; set; }
        public string? CWP_CODE { get; set; }
        public string? ACTIVITY_ID { get; set; }
        public string? ACTIVITY_NAME { get; set; }
        public int? ORIGINAL_DURATION { get; set; }
        public string? BL_PROJECT_EARLY_START { get; set; }
        public string? BL_PROJECT_EARLY_FINISH { get; set; }
        public string? START { get; set; }
        public string? FINISH { get; set; }
        public int? TOTAL_FLOAT { get; set; }
        public bool? HASCHILD { get; set; }
    }
}
