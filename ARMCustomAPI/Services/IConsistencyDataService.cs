using ARMCustomAPI.Data;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Services
{
    public interface IConsistencyDataService
    {
        Task RefreshConsistencyDataAsync();
        Task<List<FGIP_CONSISTENCY_TAG_SUMMARY>> GetConsistencyTagSummary();
        Task<List<FGIP_CONSISTENCY_TAG_DETAILS>> GetConsistencyTagDetails();
        Task<List<FGIP_CONSISTENCY_TAG_DETAILS>> GetConsistencyTagDetailsByConfigAndDiscipline(string config, string discipline);
    }
}
