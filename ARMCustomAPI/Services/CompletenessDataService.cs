using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Services
{
    public class CompletenessDataService
    {
        private readonly ApplicationDbContext _dbContext;

        public CompletenessDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshCompletenessDataAsync()
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllCompletenessDetailsDataAsync();
                await DeleteCompletenessSummaryDataAsync();
                await InsertDummyDataAsync();
                await transaction.CommitAsync();
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_SUMMARY>> GetCompletenessSummary()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY
                .Where(x => x.SUMMARY_DATE == _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY.Max(y => y.SUMMARY_DATE))
                .OrderBy(x => x.CONFIG)
                .ToListAsync();
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_DETAILS>> GetCompletenessDetails()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_DETAILS.ToListAsync();
        }
        #endregion

        #region Private Methods
        public async Task<IEnumerable<FGIP_TAG_COMPLETENESS_DETAILS>> GetAllDataAsync()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_DETAILS.ToListAsync();
        }

        public async Task DeleteAllCompletenessDetailsDataAsync()
        {
            await _dbContext.Database.ExecuteSqlRawAsync("DELETE FROM FGIP_TAG_COMPLETENESS_DETAILS");
        }

        public async Task DeleteCompletenessSummaryDataAsync()
        {
            DateTime now = DateTime.Now;
            var removeData = _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY
                .Where(x => x.SUMMARY_DATE == now.ToString("yyyy-MM-dd"));
            _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY.RemoveRange(removeData);
        }

        public async Task InsertDummyDataAsync()
        {


        }
        #endregion
    }
}
